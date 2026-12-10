/**
 * Name to display for a W3C annotation `creator` (or `lastEditor`).
 * Accepts a string, an agent object ({ name, nickname, id }) or an array of those.
 * @param {*} creator
 * @returns {string}
 */
export default function creatorName(creator) {
  if (typeof creator === 'string') {
    return creator;
  }
  if (Array.isArray(creator)) {
    return creator.map(creatorName).filter(Boolean).join(', ');
  }
  if (creator && typeof creator === 'object') {
    const value = creator.name || creator.nickname || creator.id;
    return typeof value === 'string' ? value : '';
  }
  return '';
}
