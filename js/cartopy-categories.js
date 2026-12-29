// Catégories d'objets CartoPy, partagées entre cartopy.js (affichage) et
// cartopy-edit.js (édition), pour garder une seule source de vérité sur les
// libellés, couleurs et badges utilisés pour chaque type de repère.

const CATEGORIES = {
  parking: { label: 'Parking', color: '#1a73e8', badge: 'P' },
  col: { label: 'Col', color: '#f4511e', badge: 'C' },
  sommet: { label: 'Sommet', color: '#6d4c00', badge: 'S' },
  refuge: { label: 'Refuge', color: '#1e8e3e', badge: 'R' },
  cabane: { label: 'Cabane', color: '#8d5524', badge: 'Ca' },
  bivouac: { label: 'Bivouac', color: '#00838f', badge: 'B' },
  priere: { label: 'Lieu de prière', color: '#7b1fa2', badge: '+' },
  surf: { label: 'Spot de surf', color: '#0277bd', badge: 'Su' },
  windsurf: { label: 'Spot de windsurf', color: '#00897b', badge: 'W' },
  restaurant: { label: 'Restaurant', color: '#c62828', badge: '🍴' },
};

const CATEGORY_ORDER = ['parking', 'col', 'sommet', 'refuge', 'cabane', 'bivouac', 'priere', 'surf', 'windsurf', 'restaurant'];

export { CATEGORIES, CATEGORY_ORDER };
