const rotatingText = document.getElementById("rotating-text");
const strings = [
  "Tech enthusiast!",
  "Software Developer",
  "Automation specialist",
  "Amature Gamer",
];
let currentStringIndex = 0;
let currentCharIndex = 0;
let isDeleting = false;

function typeWriterEffect() {
  if (!rotatingText) return;

  const currentString = strings[currentStringIndex];
  const displayedText = currentString.slice(0, currentCharIndex);
  rotatingText.textContent = displayedText;

  if (!isDeleting && currentCharIndex < currentString.length) {
    currentCharIndex++;
    setTimeout(typeWriterEffect, 100); // typing speed
  } else if (isDeleting && currentCharIndex > 0) {
    currentCharIndex--;
    setTimeout(typeWriterEffect, 50); // deleting speed
  } else {
    isDeleting = !isDeleting;
    currentStringIndex = !isDeleting
      ? (currentStringIndex + 1) % strings.length
      : currentStringIndex;
    setTimeout(typeWriterEffect, isDeleting ? 500 : 1000); // pause before deleting or typing new string
  }
}

typeWriterEffect();
