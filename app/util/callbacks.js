'use strict';
// This app is written with callbacks, which Mongoose dropped in v7. Accept a
// trailing callback again on the calls the app uses.
function accept(target, names) {
  names.forEach(function(name) {
    var original = target[name];
    target[name] = function() {
      var args = Array.prototype.slice.call(arguments), last = args.length - 1;
      if (typeof args[last] !== 'function') {
        return original.apply(this, args);
      }
      var callback = args.pop();
      var result = original.apply(this, args);
      if (result && typeof result.exec === 'function') {
        result = result.exec();
      }
      // setImmediate: errors thrown by the callback must not become rejections.
      Promise.resolve(result).then(
        function(value) { setImmediate(callback, null, value); },
        function(err) { setImmediate(callback, err); }
      );
    };
  });
}

module.exports = function(mongoose) {
  accept(mongoose.Model, ['create', 'find', 'findOne', 'findById', 'findOneAndUpdate',
    'findByIdAndUpdate', 'findByIdAndDelete', 'countDocuments']);
  accept(mongoose.Model.prototype, ['save']);
  accept(mongoose.Document.prototype, ['populate']);
  accept(mongoose.Query.prototype, ['exec']);
};
