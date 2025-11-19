export const boosterTypes = {
  basic: {
    name: 'Booster Basique',
    icon: '🎴',
    color: '#f39c12',
    priceMultiplier: 1,
    rareBonus: 0,
    legendaryBonus: 0,
    commonPenalty: 0,
    description: 'Booster standard',
    imageUrl: 'images/booster-pokemon.png'
  },
  premium: {
    name: 'Booster Premium',
    icon: '✨',
    color: '#3498db',
    priceMultiplier: 3,
    rareBonus: 0.10,
    legendaryBonus: 0.03,
    commonPenalty: 0,
    description: 'Meilleures chances !',
    imageUrl: 'images/booster-premium.png'
  },
  ultimate: {
    name: 'Booster Ultime',
    icon: '💎',
    color: '#9b59b6',
    priceMultiplier: 10,
    rareBonus: 0.35,
    legendaryBonus: 0.25,
    commonPenalty: -0.50,
    description: 'Légendaires garantis !',
    imageUrl: 'images/booster-ultimate.png'
  }
};

export function getBoosterPrice(boosterType, gameState) {
  const boostersPurchasedForType = getBoostersPurchasedForType(boosterType, gameState);
  const basePrice = Math.floor(100 * Math.pow(1.25, boostersPurchasedForType));
  const config = boosterTypes[boosterType];
  return Math.floor(basePrice * config.priceMultiplier);
}

function getBoostersPurchasedForType(boosterType, gameState) {
  switch (boosterType) {
    case 'basic':
      return gameState.basicBoostersPurchased || 0;
    case 'premium':
      return gameState.premiumBoostersPurchased || 0;
    case 'ultimate':
      return gameState.ultimateBoostersPurchased || 0;
    default:
      return 0;
  }
}

export function drawPokemonWithRarity(pokemons, boosterBonus = {}, upgradeBonus = {}, shinyChance = 0.005) {
  let probabilityCommon = 0.70;
  let probabilityRare = 0.25;
  let probabilityLegendary = 0.05;
  
  if (upgradeBonus.rareChanceBonus) {
    probabilityRare *= (1 + upgradeBonus.rareChanceBonus / 100);
  }
  if (upgradeBonus.legendaryChanceBonus) {
    probabilityLegendary *= (1 + upgradeBonus.legendaryChanceBonus / 100);
  }
  
  probabilityCommon += (boosterBonus.common || 0);
  probabilityRare += (boosterBonus.rare || 0);
  probabilityLegendary += (boosterBonus.legendary || 0);
  
  probabilityCommon = Math.max(0.05, probabilityCommon);
  
  const total = probabilityCommon + probabilityRare + probabilityLegendary;
  probabilityCommon /= total;
  probabilityRare /= total;
  probabilityLegendary /= total;
  try {
    if (typeof window !== 'undefined' && window.debugBoosterProbs) {
      console.debug('[BoosterProb]', {
        probabilityCommon: Number(probabilityCommon.toFixed(4)),
        probabilityRare: Number(probabilityRare.toFixed(4)),
        probabilityLegendary: Number(probabilityLegendary.toFixed(4)),
        boosterBonus,
        upgradeBonus
      });
    }
  } catch (_) { /* no-op */ }
  
  const randomValue = Math.random();
  let rarityFilter;
  if (randomValue < probabilityCommon) {
    rarityFilter = 1;
  } else if (randomValue < probabilityCommon + probabilityRare) {
    rarityFilter = 2;
  } else {
    rarityFilter = 3;
  }
  
  const filteredPokemons = pokemons.filter(pokemon => pokemon.rareté === rarityFilter);
  if (filteredPokemons.length === 0) {
    return pokemons[Math.floor(Math.random() * pokemons.length)];
  }
  
  const selectedPokemon = filteredPokemons[Math.floor(Math.random() * filteredPokemons.length)];
  
  const isShiny = Math.random() < shinyChance;
  
  if (isShiny && selectedPokemon.sprites.shiny) {
    return {
      ...selectedPokemon,
      isShiny: true,
      pokedex_id: String(selectedPokemon.pokedex_id) + '_shiny',
      sprites: {
        regular: selectedPokemon.sprites.shiny,
        shiny: selectedPokemon.sprites.shiny
      },
      rareté: 4
    };
  }
  
  return {
    ...selectedPokemon,
    isShiny: false,
    pokedex_id: String(selectedPokemon.pokedex_id)
  };
}

export function calculateCardXP(pokemon) {
  if (pokemon.isShiny) return 5000;
  switch (pokemon.rareté) {
    case 1: return 10;
    case 2: return 30;
    case 3: return 100;
    default: return 10;
  }
}

export function openBooster(boosterType, pokemons, gameState, upgradeBonus, audioManager) {
  const config = boosterTypes[boosterType];
  const boosterPrice = getBoosterPrice(boosterType, gameState);
  
  if (gameState.points < boosterPrice) {
    return { success: false, reason: 'Pas assez de points !' };
  }
  
  gameState.points -= boosterPrice;
  gameState.boostersPurchased++;
  
  switch (boosterType) {
    case 'basic':
      gameState.basicBoostersPurchased = (gameState.basicBoostersPurchased || 0) + 1;
      break;
    case 'premium':
      gameState.premiumBoostersPurchased = (gameState.premiumBoostersPurchased || 0) + 1;
      break;
    case 'ultimate':
      gameState.ultimateBoostersPurchased = (gameState.ultimateBoostersPurchased || 0) + 1;
      break;
  }
  
  const drawnCards = [];
  let totalXP = 0;
  const boosterBonus = {
    rare: config.rareBonus,
    legendary: config.legendaryBonus,
    common: config.commonPenalty || 0
  };
  
  for (let cardIndex = 0; cardIndex < 3; cardIndex++) {
    let pokemon;
    
    if (boosterType === 'ultimate' && cardIndex === 0) {
      const legendaryPokemons = pokemons.filter(p => p.rareté === 3);
      
      if (legendaryPokemons.length > 0) {
        const basePokemon = legendaryPokemons[Math.floor(Math.random() * legendaryPokemons.length)];
        
        const isShiny = Math.random() < (window.shinyChance || 0.005);
        if (isShiny) {
          pokemon = {
            ...basePokemon,
            pokedex_id: `${basePokemon.pokedex_id}_shiny`,
            isShiny: true,
            rareté: 4
          };
        } else {
          pokemon = basePokemon;
        }
      } else {
        pokemon = drawPokemonWithRarity(pokemons, boosterBonus, upgradeBonus, window.shinyChance || 0.005);
      }
    } else {
      pokemon = drawPokemonWithRarity(pokemons, boosterBonus, upgradeBonus, window.shinyChance || 0.005);
    }
    
    drawnCards.push(pokemon);
    
    const inventoryKey = String(pokemon.pokedex_id);
    const previousCount = gameState.inventory[inventoryKey] || 0;
    gameState.inventory[inventoryKey] = previousCount + 1;
    
    if (upgradeBonus.duplicatePointsEnabled && previousCount > 0) {
      let bonusPoints = Math.floor(gameState.points * 0.01) + 5;
      bonusPoints = Math.floor(bonusPoints * (1 + (upgradeBonus.globalBonusPercent || 0) / 100));
      gameState.points += bonusPoints;
    }
    
    totalXP += calculateCardXP(pokemon);
  }
  
  if (audioManager) {
    audioManager.play('booster_open');
  }
  
  return {
    success: true,
    cards: drawnCards,
    totalXP: totalXP,
    imageUrl: config.imageUrl
  };
}

export function renderCards(cards, gameState, getDisplayNameFn) {
  const cardsContainer = document.querySelector('#cards');
  if (!cardsContainer) return;
  
  const emptyMessage = cardsContainer.querySelector('p');
  if (emptyMessage && emptyMessage.textContent.includes('Aucun Pokémon')) {
    emptyMessage.remove();
  }
  
  cards.forEach(card => {
    const cardId = String(card.pokedex_id);
    let existingCard = cardsContainer.querySelector(`[data-card-id="${cardId}"]`);
    
    if (existingCard) {
      const countElement = existingCard.querySelector('.card-count');
      if (countElement) {
        countElement.textContent = `x${gameState.inventory[cardId] || 0}`;
      }
      
      existingCard.classList.add('pulse');
      setTimeout(() => existingCard.classList.remove('pulse'), 150);
    } else {
      const cardElement = createCardElement(card, gameState, getDisplayNameFn);
      cardsContainer.appendChild(cardElement);
    }
  });
}

/**
 * Crée un élément HTML pour une carte Pokémon
 */
function createCardElement(card, gameState, getDisplayNameFn) {
  const cardDiv = document.createElement('div');
  cardDiv.className = 'pokemon-card';
  cardDiv.classList.add(`rarity-${card.rareté}`);
  if (card.isShiny) cardDiv.classList.add('shiny');
  cardDiv.setAttribute('data-card-id', String(card.pokedex_id));

  if (card.isShiny) {
    cardDiv.classList.add('shiny-animate');
    setTimeout(() => cardDiv.classList.remove('shiny-animate'), 1400);
  }
  
  const nameElement = document.createElement('b');
  nameElement.textContent = getDisplayNameFn ? getDisplayNameFn(card) : card.name.fr;
  if (card.isShiny) {
    nameElement.style.color = '#FFD700';
    nameElement.style.textShadow = '0 0 10px rgba(255, 215, 0, 0.8)';
  }
  cardDiv.appendChild(nameElement);
  
  const rarityElement = document.createElement('div');
  rarityElement.className = 'card-rarity';
  const rarityNames = {
    1: 'Commun',
    2: 'Rare',
    3: 'Légendaire'
  };
  const rarityName = card.isShiny ? '✨ Shiny' : (rarityNames[card.rareté] || 'Inconnu');
  rarityElement.textContent = rarityName;
  cardDiv.appendChild(rarityElement);
  
  const imageElement = document.createElement('img');
  imageElement.src = card.sprites.regular;
  imageElement.alt = card.name.fr;
  cardDiv.appendChild(imageElement);

  const atk = (card.stats && (card.stats.atk ?? card.stats.attack)) ?? card.atk ?? card.attack;
  const def = (card.stats && (card.stats.def ?? card.stats.defense)) ?? card.def ?? card.defense;
  const vit = (card.stats && (card.stats.vit ?? card.stats.speed)) ?? card.vit ?? card.speed;
  const hp  = (card.stats && (card.stats.hp)) ?? card.hp;
  if (atk != null || def != null || vit != null || hp != null) {
    const statsWrap = document.createElement('div');
    statsWrap.className = 'card-stats';
    const addPart = (className, title, label) => {
      const span = document.createElement('span');
      span.className = className;
      span.title = title;
      span.textContent = label;
      return span;
    };
    const parts = [];
    if (atk != null) parts.push(addPart('st-atk', 'Attaque', `ATK ${atk}`));
    if (def != null) parts.push(addPart('st-def', 'Défense', `DEF ${def}`));
    if (vit != null) parts.push(addPart('st-vit', 'Vitesse', `VIT ${vit}`));
    if (hp != null)  parts.push(addPart('st-hp', 'Points de vie', `HP ${hp}`));
    parts.forEach((el, idx) => {
      if (idx > 0) statsWrap.appendChild(document.createTextNode(' · '));
      statsWrap.appendChild(el);
    });
    cardDiv.appendChild(statsWrap);
  }
  
  const cardId = String(card.pokedex_id);
  const countElement = document.createElement('div');
  countElement.className = 'card-count';
  countElement.textContent = `x${gameState.inventory[cardId] || 0}`;
  cardDiv.appendChild(countElement);
  
  return cardDiv;
}

export function initializeBoosterButtons(gameState, updatePricesFn) {
  const boosterControls = document.querySelector('#booster-controls');
  if (!boosterControls) return;
  boosterControls.textContent = '';
  
  const buttons = {};
  
  Object.keys(boosterTypes).forEach(type => {
    const config = boosterTypes[type];
    const button = document.createElement('button');
    button.type = 'button';
    const price = getBoosterPrice(type, gameState);
    
    button.className = 'booster-button';
    if (type === 'premium') button.classList.add('premium');
    if (type === 'ultimate') button.classList.add('ultimate');
    
    button.textContent = `${config.icon} ${config.name} (${price} 💰)`;
    button.dataset.boosterType = type;
    button.title = config.description;
    
    boosterControls.appendChild(button);
    buttons[type] = button;
  });
  
  return buttons;
}

/**
 * Affiche l'overlay et l'animation d'ouverture de booster, puis la révélation des cartes
 * @param {Array} cards - Les cartes tirées (3 éléments)
 * @param {string} imageUrl - Image du booster (selon le type)
 * @param {Function} onDone - Callback appelé quand l'utilisateur valide
 * @param {Object} audioManager - Pour jouer des sons additionnels si nécessaire
 */
export function showBoosterOpeningOverlay(cards, imageUrl, onDone, audioManager) {
  if (document.querySelector('.booster-overlay')) return;
  
  const overlay = document.createElement('div');
  overlay.className = 'booster-overlay';
  
  const tip = document.createElement('div');
  tip.className = 'booster-tip';
  tip.textContent = 'Clique sur le booster pour l\'ouvrir';
  overlay.appendChild(tip);
  
  const pack = document.createElement('div');
  pack.className = 'booster-pack';
  
  const img = document.createElement('img');
  img.className = 'booster-pack-img';
  img.src = imageUrl || 'images/booster-pokemon.png';
  img.alt = 'Booster';
  pack.appendChild(img);
  overlay.appendChild(pack);
  
  document.body.appendChild(overlay);
  
  const playOpen = () => {
    pack.classList.add('shake');
    setTimeout(() => {
      pack.classList.remove('shake');
      pack.classList.add('open');
      for (let particleIndex = 0; particleIndex < 12; particleIndex++) {
        const particleEl = document.createElement('div');
        particleEl.className = 'booster-particle';
        const angle = (Math.PI * 2 * particleIndex) / 12;
        const radius = 140 + Math.random() * 40;
        particleEl.style.setProperty('--tx', `${Math.cos(angle) * radius}px`);
        particleEl.style.setProperty('--ty', `${Math.sin(angle) * radius}px`);
        overlay.appendChild(particleEl);
        setTimeout(() => particleEl.remove(), 1000);
      }
      
      setTimeout(() => {
        pack.remove();
        tip.textContent = 'Cartes obtenues';
        
        const reveal = document.createElement('div');
        reveal.className = 'booster-cards-reveal';
        
        cards.forEach((card, idx) => {
          const cardWrap = document.createElement('div');
          cardWrap.className = 'booster-revealed-card';
          cardWrap.style.animationDelay = `${0.1 * (idx + 1)}s`;

          const cardDiv = createCardElement(card, gameState, (c) => {
            const currentLang = (typeof window !== 'undefined' && window.getCurrentLanguage) ? window.getCurrentLanguage() : 'fr';
            const baseName = c?.name?.[currentLang] || c?.name?.fr || c?.name?.en || '???';
            return c?.isShiny ? `✨ ${baseName}` : baseName;
          });
          cardWrap.appendChild(cardDiv);
          reveal.appendChild(cardWrap);
        });
        
        overlay.appendChild(reveal);
        
  const validate = document.createElement('button');
  validate.type = 'button';
        validate.className = 'booster-validate-btn';
        validate.textContent = 'Valider';
        validate.addEventListener('click', () => {
          overlay.classList.add('fade-out');
          setTimeout(() => {
            overlay.remove();
            if (typeof onDone === 'function') onDone();
          }, 350);
        }, { once: true });
        overlay.appendChild(validate);
      }, 400);
    }, 550);
  };
  
  pack.addEventListener('click', () => {
    if (audioManager) {
      const hasShiny = Array.isArray(cards) && cards.some(c => c && c.isShiny);
      if (hasShiny) {
        audioManager.play('shiny');
      }
    }
    playOpen();
  }, { once: true });
}

/**
 * Met à jour les prix affichés sur les boutons de boosters
 */
export function updateBoosterPrices(boosterButtons, gameState) {
  Object.keys(boosterButtons).forEach(type => {
    const button = boosterButtons[type];
    const config = boosterTypes[type];
    const price = getBoosterPrice(type, gameState);
    button.textContent = `${config.icon} ${config.name} (${price} 💰)`;
  });
}
