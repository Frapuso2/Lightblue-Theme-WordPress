// Bootstrap mobile navbar toggle
document.addEventListener('DOMContentLoaded', function () {
  var toggle = document.querySelector('.navbar-toggle');
  var collapse = document.querySelector('.navbar-collapse');
  if (toggle && collapse) {
    toggle.addEventListener('click', function () {
      collapse.classList.toggle('in');
    });
  }
});
