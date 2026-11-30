// Christmas tree next to the title from 22 November to 6 January.
const d = new Date(), m = d.getMonth(), day = d.getDate();
if ((m === 10 && day >= 22) || m === 11 || (m === 0 && day <= 6)) {
  const img = Object.assign(new Image(), { src: "https://cdn.jsdelivr.net/gh/jdecked/twemoji@15.1.0/assets/svg/1f384.svg", alt: "" });
  document.querySelector(".brand h1").append(img);
}
