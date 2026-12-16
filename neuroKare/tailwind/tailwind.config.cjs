// Rebuild ../tailwind.css after adding or removing Tailwind classes:
//   npx tailwindcss@3.4 -c neuroKare/tailwind/tailwind.config.cjs -i neuroKare/tailwind/input.css -o neuroKare/tailwind.css --minify
// (run from the repository root). Theme values match the original Play CDN config.
module.exports = {
  content: ['./neuroKare/index.html', './neuroKare/app.js'],
  theme: { extend: {
    colors: { mystic: { blue:'#0a1128', darkBlue:'#050814', red:'#6b0f1a', gold:'#d4af37', glow:'#ffaa00', water:'#1e3c78' } },
    fontFamily: { serif:['Outfit','sans-serif'], display:['Syncopate','sans-serif'], sans:['Outfit','sans-serif'] }
  } }
};
