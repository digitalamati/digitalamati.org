#lang racket/base
;; AmatiML render service.
;;
;;   POST /api/render   body: Racket/AmatiML source -> {"svg": ..., "errors": ...}
;;   GET  /api/health   renders a tiny drawing, 200 if that works
;;
;; Submitted code is arbitrary code, so nothing here tries to inspect it.
;; Each run is a separate process under its own unprivileged uid (one per
;; slot), with rlimits, a deadline and an output cap; everything owned by that
;; uid is killed afterwards. This process runs as container root only so it can
;; switch uid. The container itself has no internet and a read-only filesystem.

(require json
         racket/async-channel
         racket/port
         racket/string
         web-server/http
         web-server/safety-limits
         web-server/web-server
         net/url
         (prefix-in lift: web-server/dispatchers/dispatch-lift))

(define max-source-bytes (* 256 1024))
(define max-svg-bytes (* 8 1024 1024))
(define max-error-bytes (* 16 1024))
(define run-seconds 10)
(define queue-seconds 10)
(define slot-uids '(20001 20002 20003))

(define racket-path
  (path->string (or (find-executable-path "racket") (error "racket not found"))))

(define slots (make-async-channel))
(for ([uid slot-uids]) (async-channel-put slots uid))

(define child-env
  (make-environment-variables
   #"PATH" #"/usr/local/bin:/usr/bin:/bin"
   #"HOME" #"/nonexistent"
   #"LANG" #"C.UTF-8"))

(define (as-uid uid . cmd)
  (define id (number->string uid))
  (append (list "/usr/bin/setpriv" "--reuid" id "--regid" id
                "--clear-groups" "--no-new-privs")
          cmd))

;; Kill every process the slot's uid still owns, repeating to beat forks.
(define (reap uid)
  (define cmd
    (as-uid uid "/bin/sh" "-c"
            "for i in 1 2 3 4 5 6 7 8 9 10; do kill -9 -1 2>/dev/null || exit 0; sleep 0.02; done"))
  (define-values (p out in err)
    (apply subprocess #f #f #f (car cmd) (cdr cmd)))
  (close-output-port in)
  (subprocess-wait p)
  (close-input-port out)
  (close-input-port err))

;; Read up to `limit` bytes; call `on-overflow` if there is more.
(define (read-capped in limit on-overflow)
  (define o (open-output-bytes))
  (let loop ([left limit])
    (define b (read-bytes-avail-some in (min 65536 (add1 left))))
    (cond [(eof-object? b) (void)]
          [(> (bytes-length b) left) (on-overflow)]
          [else (write-bytes b o) (loop (- left (bytes-length b)))]))
  (get-output-bytes o))

(define (read-bytes-avail-some in n)
  (define buf (make-bytes n))
  (define got (read-bytes-avail! buf in))
  (if (eof-object? got) got (subbytes buf 0 got)))

(define (decode bs) (bytes->string/utf-8 bs #\?))

;; -> (values svg-string error-string)
(define (run-in-slot uid source)
  (define cmd
    (append (list "/usr/bin/choom" "-n" "1000" "--")
            (as-uid uid "/usr/bin/prlimit" "--core=0" "--fsize=0" "--nofile=64"
                    "--nproc=32" (format "--cpu=~a" run-seconds)
                    "--as=1610612736"
                    "/usr/bin/env" "-u" "_" racket-path)))
  (define problem #f)
  (define-values (p out in err)
    (parameterize ([current-environment-variables child-env])
      (apply subprocess #f #f #f (car cmd) (cdr cmd))))
  (define (stop! why)
    (unless problem (set! problem why))
    (reap uid))
  (define writer
    (thread (lambda ()
              (with-handlers ([exn:fail? void]) (write-bytes source in))
              (with-handlers ([exn:fail? void]) (close-output-port in)))))
  (define out-bytes #"")
  (define err-bytes #"")
  (define readers
    (list (thread (lambda ()
                    (set! out-bytes (read-capped out max-svg-bytes
                                                 (lambda () (stop! "The program produced too much output."))))))
          (thread (lambda ()
                    (set! err-bytes (read-capped err max-error-bytes
                                                 (lambda () (stop! "The program printed too many errors."))))))))
  (unless (sync/timeout run-seconds p)
    (stop! (format "The program was stopped after ~a seconds." run-seconds)))
  ;; Also closes the pipes if a background process is still holding them.
  (reap uid)
  (subprocess-wait p)
  (for ([t readers]) (sync/timeout 2 t))
  (kill-thread writer)
  (for ([port (list out err)]) (close-input-port port))
  (close-output-port in)
  (define svgs (regexp-match* #rx"<svg.*?</svg>" (decode out-bytes)))
  (define errors
    (string-trim (string-append (decode err-bytes) (if problem (string-append "\n" problem) ""))))
  (values (string-join svgs "\n")
          (if (and (null? svgs) (string=? errors "") (not (zero? (subprocess-status p))))
              "The program was stopped (out of memory?)."
              errors)))

(define (render source)
  (define uid (sync/timeout queue-seconds slots))
  (if uid
      (dynamic-wind
       void
       (lambda () (run-in-slot uid source))
       (lambda () (async-channel-put slots uid)))
      (values #f "The server is busy. Please try again in a moment.")))

(define (json-response code data)
  (response/full code #f (current-seconds) #"application/json; charset=utf-8"
                 (list (header #"Cache-Control" #"no-store"))
                 (list (jsexpr->bytes data))))

(define health-source #"(require AmatiML)\n(sketch (list (label \"X\" origin)))\n(end-drawing)\n")

(define (handle req)
  (define path (map path/param-path (url-path (request-uri req))))
  (define method (request-method req))
  (cond
    [(and (equal? path '("api" "render")) (equal? method #"POST"))
     (define-values (svg errors) (render (or (request-post-data/raw req) #"")))
     (json-response (if svg 200 503) (hasheq 'svg (or svg "") 'errors errors))]
    [(and (equal? path '("api" "health")) (equal? method #"GET"))
     (define-values (svg errors) (render health-source))
     (define ok? (and svg (string-prefix? svg "<svg")))
     (json-response (if ok? 200 503) (hasheq 'ok (and ok? #t)))]
    [else (json-response 404 (hasheq 'errors "Not found" 'svg ""))]))

(module+ main
  (serve #:dispatch (lift:make handle)
         #:port 8080
         #:safety-limits (make-safety-limits
                          #:max-waiting 64
                          #:request-read-timeout 15
                          #:max-request-body-length max-source-bytes
                          #:response-timeout 60))
  (printf "amati-runner listening on 8080\n")
  (flush-output)
  (sync never-evt))
