$("#max-code").click(function(){
    
    $( ".dap-console-right-section" ).toggle();
    if (isFull == true){
        isFull = false;
        $( ".dap-console-left-section" ).css({"width":"50%"});
        $("#max-code").html("Maximize Code");
	$("#snap-out").toggle();
    } else {
        isFull = true;
        $("#max-code").html("Restore Split");
	$("#snap-out").toggle();
        $( ".dap-console-left-section" ).css({"width":"95%"});
    }
});

var editor = CodeMirror.fromTextArea(document.getElementById("code"), {
    lineNumbers: true,
    lineWrapping:true,
    scrollbarStyle:null,
    matchBrackets:true
});

// Render the editor's program on the server; only the latest answer is shown.
var latest = 0;
function renderInstrument() {
  var mine = ++latest;
  $.ajax({
    url: '/api/render',
    method: 'POST',
    contentType: 'text/plain; charset=utf-8',
    data: editor.getValue(),
    dataType: 'json'
  }).always(function(data, status) {
    if (mine !== latest) { return; }
    if (status !== 'success' && data.status === 401) { window.location = '/login/'; return; }
    var response = status === 'success' ? data : (data.responseJSON || {});
    var errors = response.errors || (status === 'success' ? '' : 'Could not reach the rendering server.');
    if (errors) {
      // Escaped: error text can echo parts of the program.
      $.notify({ message: $('<div>').text(errors).html() }, { type: 'danger' });
    }
    if (status === 'success') { $('#output').html(response.svg); }
    $('#output').fadeTo('fast', 1);
  });
}
renderInstrument();

var timeout;
editor.on('change',function(){
    $('#output').fadeTo("fast",0.5);
    clearTimeout(timeout);
    timeout = setTimeout(function(){ 
        renderInstrument();
    }, 1000);
});

var isFull = false;
$("#snap-out").click(function(){
    
    $( ".dap-console-left-section" ).toggle();
    if (isFull == true){
        isFull = false;
        $( ".dap-console-right-section" ).css({"width":"50%"});
        $("#snap-out").html("Maximize Instrument");
	$("#max-code").toggle();
    } else {
        isFull = true;
        $("#snap-out").html("Restore Split");
        $( ".dap-console-right-section" ).css({"width":"95%"});
	$("#max-code").toggle();
    }
});

$("#download-instrument").click(function(){
    var blob = new Blob(["Created on THE DIGITAL AMATI PROJECT. All rights reserved. www.digitalamati.org", $("#output").html(), "<br>Created on the Digital Amati Project."], {type: "text/plain;charset=utf-8"});
    saveAs(blob, "instrument.html");

});
$("#download-code").click(function(){
    var blob = new Blob([editor.getValue()], {type: "text/plain;charset=utf-8"});
    saveAs(blob, "code.scm");

});

$("#refresh").click(function(){
    $('#output').fadeTo("fast",0.5);
    clearTimeout(timeout);
    timeout = setTimeout(function(){ 
        renderInstrument();
    }, 1000);

});

