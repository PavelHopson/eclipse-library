document.addEventListener("DOMContentLoaded", function () {
  var modeSwitch = document.querySelector(".mode-switch");

  modeSwitch.addEventListener("click", function () {
    document.documentElement.classList.toggle("light");
    modeSwitch.classList.toggle("active");
  });
});

// VanillaTilt listens to the mouse. Keep vertical swipes available for page scrolling.
for (const card of document.querySelectorAll('.box')) {
  let timer;
  function tilt(event) {
    if (event.pointerType === 'mouse' || !event.isPrimary) return;
    clearTimeout(timer);
    const rect = card.getBoundingClientRect();
    const yaw = 24 * ((event.clientX - rect.left) / rect.width - .5);
    const pitch = 16 * (.5 - (event.clientY - rect.top) / rect.height);
    card.style.transform = 'perspective(1000px) rotateY(' + yaw + 'deg) rotateX(' + pitch + 'deg)';
  }
  function release(event) {
    if (event.pointerType !== 'mouse') timer = setTimeout(() => card.vanillaTilt.reset(), 380);
  }
  card.addEventListener('pointerdown', tilt);
  card.addEventListener('pointermove', tilt);
  card.addEventListener('pointerup', release);
  card.addEventListener('pointercancel', release);
}
