/** Music player in the header: play/stop and volume, independent of the screens. */
const $player = document.getElementById("player");
const $song = $player.querySelector("audio");
const $toggle = $player.querySelector("button");

function stop() {
  $song.pause();
  $song.currentTime = 0;
}

$toggle.onclick = () => ($song.paused ? $song.play().catch(() => {}) : stop());
$song.onplay = $song.onpause = () => ($toggle.textContent = $song.paused ? "▶ Play" : "■ Stop");
$player.querySelector("input").oninput = (e) => ($song.volume = e.target.value);

/** Shown only to the host; hiding it (sign-out) stops the music. */
export function showPlayer(on) {
  $player.hidden = !on;
  if (!on) stop();
}
