/* EVOLUTION 1: THE RUNNER (lanes) — the playable characters.
 * Data only (looks + shop info). main.js uses it for the shop, characters3d.js uses `look` to build each 3D model.
 * Classic script, loaded before main.js. Prices are in game coins (saved on the device for now). */
window.EvoCharacters = [
  { id: 'kofi', name: 'Kofi', tag: 'Street runner', cost: 0, sw: '#d62828',
    look: { style: 'cap', skin: '#8a5a3c', hair: '#15110f', cap: '#d62828', top: '#f4b400', topStyle: 'hoodie', pants: '#2b4570', shoes: '#f8f9fa', sole: '#d9dee5', accent: '#38e1ff', pack: '#2e8b57', sleeves: 'long' } },
  { id: 'ama', name: 'Ama', tag: 'Gold jacket', cost: 300, sw: '#1f8f5f',
    look: { style: 'ponytail', skin: '#7a4a32', hair: '#1a1210', band: '#f4b400', top: '#1f8f5f', topStyle: 'jacket', pants: '#1c1f2b', shoes: '#f8f9fa', sole: '#f4b400', accent: '#ffd84a', sleeves: 'long' } },
  { id: 'jet', name: 'Jet', tag: 'Neon courier', cost: 600, sw: '#7a3cff',
    look: { style: 'afro', skin: '#5e3a28', hair: '#0d0d10', shades: '#ff3df2', top: '#c9d1d9', topStyle: 'jacket', pants: '#6a2fd0', shoes: '#b6ff00', sole: '#1b1d24', accent: '#ff3df2', sleeves: 'long' } },
  { id: 'shadow', name: 'Shadow', tag: 'Silent ninja', cost: 1000, sw: '#e5383b',
    look: { style: 'ninja', skin: '#a9714a', hair: '#101216', top: '#15171c', topStyle: 'wrap', pants: '#15171c', shoes: '#262a33', sole: '#0d0f13', accent: '#e5383b', scarf: '#e5383b', sleeves: 'long' } },
  { id: 'nova', name: 'Nova', tag: 'Astronaut', cost: 1600, sw: '#ff7a1a',
    look: { style: 'astro', skin: '#c68a5a', hair: '#2a1c14', top: '#eef2f7', topStyle: 'suit', pants: '#e1e6ee', shoes: '#ff7a1a', sole: '#c7ced8', accent: '#ff7a1a', glove: '#ff7a1a', sleeves: 'long' } },
  { id: 'evo9', name: 'Evo-9', tag: 'Robot', cost: 2400, sw: '#3E8BFF',
    look: { style: 'robot', skin: '#9fb0c3', top: '#9fb0c3', topStyle: 'robot', pants: '#5d6b7c', shoes: '#2a3340', sole: '#3E8BFF', accent: '#5FE3FF', sleeves: 'long' } }
];
