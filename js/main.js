if ('scrollRestoration' in history) {
  history.scrollRestoration = 'manual';
}

import { saveProgress, loadProgress, resetProgress } from './storage.js';
import { gainXP, updateXPDisplay, calculateXPForNextLevel } from './levels.js';
import { pokemonDataDB } from './data.js';
import { checkAchievements, renderAchievements } from './achievements.js';
import {
  AudioManager,
  initializeTabs,
  showLevelUpNotification,
  createClickAnimation,
  initializePlaytimeDisplay,
  initializeVolumeControls
} from './ui.js';
import { openBooster, renderCards, initializeBoosterButtons, updateBoosterPrices, showBoosterOpeningOverlay } from './cards.js';
import { purchaseUpgrade, renderUpgradeBranches, updateAllUpgradeCards, applyUpgradeEffect, upgradeTracksData } from './upgrades.js';
import { initializeBattleSystem } from './combat.js';

const gameState = {
  points: 0,
  inventory: {},
  playerLevel: 1,
  currentXP: 0,
  xpToNextLevel: 100,
  autoClickerLevel: 0,
  purchasedUpgrades: {},
  totalClicks: 0,
  totalUpgradesPurchased: 0,
  totalVictories: 0,
  achievementState: {},
  boostersPurchased: 0,
  basicBoostersPurchased: 0,
  premiumBoostersPurchased: 0,
  ultimateBoostersPurchased: 0,
  selectedLanguage: 'fr',
  totalPlaytime: 0,
  sessionStartTime: Date.now(),
  flatClickBonus: 0,
  clickPercentBonus: 0,
  criticalChance: 0,
  passivePointsPerSecondBase: 0,
  passivePercentBonus: 0,
  rareChanceBonus: 0,
  legendaryChanceBonus: 0,
  duplicatePointsEnabled: false
};

let pokemons = [];
let currentLanguage = 'fr';
const audioManager = new AudioManager();

window.shinyChance = 0.005;
window.True = true;
window.False = false;
window.setShinyMode = function(enabled = true) {
  if (typeof enabled === 'string') {
    enabled = enabled.toLowerCase() === 'true';
  }
  window.shinyChance = enabled ? 1.0 : 0.005;
  console.log(enabled
    ? '🌟 Mode SHINY activé ! Tous les Pokémon peuvent être shiny (100%).'
    : '✨ Mode SHINY désactivé. Retour aux chances normales (0.5%).');
  return window.shinyChance;
};

function initializeRaritySort() {
  const sortBtn = document.getElementById('sort-rarity-btn');
  if (!sortBtn) return;
  let descending = true;
  sortBtn.setAttribute('aria-label', 'Trier par rareté (du plus rare au plus commun)');
  const getRarityValue = (el) => {
    let base = 0;
    el.classList.forEach(cls => {
      if (cls.startsWith('rarity-')) {
        const num = parseInt(cls.slice('rarity-'.length), 10);
        if (!isNaN(num)) base = num;
      }
    });
    return el.classList.contains('shiny') ? 100 + base : base;
  };
  sortBtn.addEventListener('click', () => {
    const container = document.getElementById('cards');
    if (!container) return;
    const cardNodes = Array.from(container.querySelectorAll('.pokemon-card[data-card-id]'));
    cardNodes.sort((a,b) => {
      const ra = getRarityValue(a);
      const rb = getRarityValue(b);
      return descending ? (rb - ra) : (ra - rb);
    });
    cardNodes.forEach(node => container.appendChild(node));
    descending = !descending;
    sortBtn.textContent = descending ? 'Trier rareté ↓' : 'Trier rareté ↑';
    sortBtn.setAttribute('aria-label', sortBtn.textContent);
    applyPokedexFilters();
  });
}

let pokedexSearchDebounce = null;
function initializePokedexFilters() {
  const search = document.getElementById('pokedex-search');
  const chips = document.querySelectorAll('#rarity-filters .chip');
  if (search) {
    search.addEventListener('input', () => {
      clearTimeout(pokedexSearchDebounce);
      pokedexSearchDebounce = setTimeout(applyPokedexFilters, 200);
    });
  }
  if (chips && chips.length) {
    chips.forEach(chip => {
      chip.addEventListener('click', () => {
        document.querySelectorAll('#rarity-filters .chip').forEach(c => {
          c.classList.toggle('active', c === chip);
          c.setAttribute('aria-selected', c === chip ? 'true' : 'false');
        });
        applyPokedexFilters();
      });
    });
  }
  applyPokedexFilters();
}

function applyPokedexFilters() {
  const cardsContainer = document.getElementById('cards');
  if (!cardsContainer) return;
  const search = document.getElementById('pokedex-search');
  const activeChip = document.querySelector('#rarity-filters .chip.active');
  const query = (search?.value || '').trim().toLowerCase();
  const filter = activeChip?.dataset?.filter || 'all';

  const allCards = cardsContainer.querySelectorAll('.pokemon-card[data-card-id]');
  let visibleCount = 0;
  allCards.forEach(card => {
    let show = true;
    const nameEl = card.querySelector('b');
    const name = (nameEl?.textContent || '').toLowerCase();
    if (query && !name.includes(query)) show = false;
    if (filter !== 'all') {
      if (filter === 'shiny') {
        if (!card.classList.contains('shiny')) show = false;
      } else {
        if (!card.classList.contains(`rarity-${filter}`)) show = false;
      }
    }
    card.style.display = show ? '' : 'none';
    if (show) visibleCount++;
  });
  const countEl = document.getElementById('pokedex-count');
  if (countEl) {
    countEl.textContent = `${visibleCount} affichées / ${allCards.length}`;
  }
}

async function initializeGame() {
  const savedData = loadProgress();
  if (savedData) {
    Object.assign(gameState, savedData);
    gameState.sessionStartTime = Date.now();
    
    if (!gameState.xpToNextLevel || gameState.playerLevel > 1) {
      gameState.xpToNextLevel = calculateXPForNextLevel(gameState.playerLevel);
    }
    
    Object.keys(gameState.purchasedUpgrades).forEach(upgradeId => {
      const parts = upgradeId.split('_');
      const level = parseInt(parts.pop()) - 1;
      const trackId = parts.join('_');
      applyUpgradeEffect(trackId, level, gameState);
    });
    
    const pointsDisplay = document.querySelector('#points');
    if (pointsDisplay) {
      pointsDisplay.textContent = gameState.points;
    }
  }
  
  pokemons = Array.isArray(pokemonDataDB) ? pokemonDataDB : [];
  
  const soundList = ['victory', 'defeat', 'level_up', 'booster_open', 'shiny', 'purchase'];
  await audioManager.init(soundList);
  initializeVolumeControls(audioManager);
  
  initializeTabs();
  updateXPDisplay(gameState);
  initializePlaytimeDisplay(gameState);
  renderAchievements(gameState);
  
  initializeClicker();
  initializeUpgradeSystem();
  initializeBoosterSystem();
  initializeBattleSystem(gameState, pokemons, audioManager, handleVictory);
  initializeLanguageSelector();
  
  const initialOwned = getOwnedCardsList();
  const cardsContainer = document.querySelector('#cards');
  if (initialOwned.length) {
    if (cardsContainer) {
      while (cardsContainer.firstChild) cardsContainer.removeChild(cardsContainer.firstChild);
    }
    renderCards(initialOwned, gameState, getDisplayName);
  } else if (cardsContainer) {
    const emptyMsg = document.createElement('p');
    emptyMsg.style.gridColumn = '1 / -1';
    emptyMsg.style.textAlign = 'center';
    emptyMsg.style.color = '#ecf0f1';
    emptyMsg.style.padding = '3rem';
    emptyMsg.style.fontSize = '1.4rem';
    emptyMsg.style.fontWeight = '500';
    emptyMsg.style.background = 'rgba(0, 0, 0, 0.4)';
    emptyMsg.style.borderRadius = '12px';
    emptyMsg.style.backdropFilter = 'blur(10px)';
    emptyMsg.textContent = '📦 Aucun Pokémon dans votre collection.';
    const breakLine = document.createElement('br');
    emptyMsg.appendChild(breakLine);
    emptyMsg.appendChild(document.createTextNode('Achetez un booster pour commencer !'));
    cardsContainer.appendChild(emptyMsg);
  }
  
  initializeRaritySort();
  initializePokedexFilters();
  initializeKonamiCode();
  
  const resetButton = document.getElementById('reset-btn');
  if (resetButton) {
    resetButton.addEventListener('click', () => {
      const confirmation = confirm('Voulez-vous vraiment réinitialiser votre progression ? Cette action est irréversible.');
      if (confirmation) {
        try { resetProgress(); } catch (error) { console.warn('Reset progress failed:', error); }
        window.location.reload();
      }
    });
  }
  
  startPeriodicChecks();
  preventButtonScrollBehavior();
}

function preventButtonScrollBehavior() {
  document.addEventListener('click', (e) => {
    const button = e.target.closest('button');
    if (button && !button.hasAttribute('type')) {
      e.preventDefault();
    }
  }, true);
  
  const observer = new MutationObserver((mutations) => {
    mutations.forEach((mutation) => {
      mutation.addedNodes.forEach((node) => {
        if (node.nodeType === 1) {
          if (node.tagName === 'BUTTON' && !node.hasAttribute('type')) {
            node.setAttribute('type', 'button');
          }
          if (node.querySelectorAll) {
            node.querySelectorAll('button:not([type])').forEach(btn => {
              btn.setAttribute('type', 'button');
            });
          }
        }
      });
    });
  });
  
  observer.observe(document.body, {
    childList: true,
    subtree: true
  });
}

function initializeClicker() {
  const clickButton = document.querySelector('#clickBtn');
  const pointsDisplay = document.querySelector('#points');
  
  if (!clickButton) return;
  
  clickButton.addEventListener('click', (event) => {
    let clickValue = 1;
    clickValue += (gameState.flatClickBonus || 0);
    clickValue = Math.floor(clickValue * (1 + (gameState.clickPercentBonus || 0) / 100));
    
    if (gameState.criticalChance && Math.random() < gameState.criticalChance / 100) {
      clickValue *= 10;
      audioManager.play('shiny');
    }
    
    gameState.points += clickValue;
    gameState.totalClicks++;
    gainXP(1, gameState, onLevelUp);
    
    if (pointsDisplay) {
      pointsDisplay.textContent = gameState.points;
    }
    
    createClickAnimation(event, clickValue);
    updateAllUpgradeCards(gameState);
    saveProgress(gameState);
  });
}

function startPeriodicChecks() {
  setInterval(() => {
    const hasNewAchievements = checkAchievements(gameState, pokemons);
    if (hasNewAchievements) {
      renderAchievements(gameState);
      saveProgress(gameState);
    }
  }, 30000);
  
  setInterval(() => {
    saveProgress(gameState);
  }, 300000);
  
  setInterval(() => {
    if (gameState.passivePointsPerSecondBase) {
      let passiveGain = gameState.passivePointsPerSecondBase;
      passiveGain = Math.floor(passiveGain * (1 + (gameState.passivePercentBonus || 0) / 100));
      gameState.points += passiveGain;
      
      const pointsDisplay = document.querySelector('#points');
      if (pointsDisplay) {
        pointsDisplay.textContent = gameState.points;
      }
      
      updateAllUpgradeCards(gameState);
    }
  }, 1000);
}

function onLevelUp(level, title) {
  audioManager.play('level_up');
  showLevelUpNotification(level, title);
  updateXPDisplay(gameState);
  saveProgress(gameState);
}

/**
 * Initialise le système d'améliorations
 */
function initializeUpgradeSystem() {
  renderUpgradeBranches(gameState);
  
  // Event delegation pour les boutons d'achat
  const upgradesContainer = document.querySelector('#upgrades');
  if (upgradesContainer) {
    upgradesContainer.addEventListener('click', (event) => {
      const target = event.target;
      if (target.classList.contains('upgrade-buy-btn')) {
        // Empêche le focus/bouton de provoquer un scroll ou reflow gênant
        event.preventDefault();
        event.stopPropagation();
        const trackId = target.dataset.trackId;
        const card = document.getElementById(`upgrade-card-${trackId}`);
        if (!card) return;
        const currentLevel = parseInt(card.dataset.currentLevel);
        
        // Sauvegarder la position de scroll du conteneur d'onglet avant re-render
        const tabContainer = target.closest('.tab-content') || document.querySelector('.tab-content.active');
        const previousScrollTop = tabContainer ? tabContainer.scrollTop : 0;
        const previousFocused = document.activeElement;
        
        const result = purchaseUpgrade(trackId, currentLevel, gameState, audioManager);
        if (result.success) {
          card.dataset.currentLevel = String(currentLevel + 1);
          renderUpgradeBranches(gameState);
          
          // Restaurer la position du conteneur d'onglet si applicable
          if (tabContainer) {
            tabContainer.scrollTop = previousScrollTop;
          }
          
          // Option: replacer le focus sur le même bouton s'il existe encore
          if (previousFocused && previousFocused.id) {
            const newButton = document.getElementById(previousFocused.id);
            if (newButton) newButton.focus({ preventScroll: true });
          }
          
          // Highlight léger sur la carte mise à jour
          const updatedCard = document.getElementById(`upgrade-card-${trackId}`);
          if (updatedCard) {
            updatedCard.classList.add('upgrade-pulse');
            setTimeout(() => updatedCard.classList.remove('upgrade-pulse'), 600);
          }
          
          const pointsDisplay = document.querySelector('#points');
          if (pointsDisplay) {
            pointsDisplay.textContent = gameState.points;
          }
          
          saveProgress(gameState);
        }
      }
    });
  }
}

/**
 * Initialise le système de boosters
 */
function initializeBoosterSystem() {
  const boosterContainer = document.querySelector('.booster-container');
  if (!boosterContainer) {
    console.error('❌ Conteneur de boosters introuvable');
    return;
  }
  
  const boosterButtons = initializeBoosterButtons(gameState, () => {
    updateBoosterPrices(boosterButtons, gameState);
  });
  
  boosterContainer.addEventListener('click', (event) => {
    const button = event.target.closest('[data-booster-type]');
    if (!button) return;
    
    const boosterType = button.dataset.boosterType;
    const upgradeBonus = {
      rareChanceBonus: gameState.rareChanceBonus || 0,
      legendaryChanceBonus: gameState.legendaryChanceBonus || 0,
      duplicatePointsEnabled: gameState.duplicatePointsEnabled || false
    };
    
    const result = openBooster(boosterType, pokemons, gameState, upgradeBonus, audioManager);
    
    if (result.success) {
      // Mettre à jour l'affichage des points
      const pointsDisplay = document.querySelector('#points');
      if (pointsDisplay) {
        pointsDisplay.textContent = gameState.points;
      }
      
      // Mettre à jour les prix des boosters
      updateBoosterPrices(boosterButtons, gameState);
      
      // Animation d'ouverture de booster, puis rendre les cartes à la validation
      showBoosterOpeningOverlay(result.cards, result.imageUrl, () => {
        renderCards(result.cards, gameState, getDisplayName);
        // Ré-appliquer la recherche/filtre sur les nouvelles cartes
        applyPokedexFilters();
      }, audioManager);
      
      // Sauvegarder
      saveProgress(gameState);
      
      // Vérifier immédiatement les succès après l'ouverture
      checkAchievements(gameState, pokemons);
      renderAchievements(gameState);
    }
  });
  
  // Mettre à jour les prix initiaux
  updateBoosterPrices(boosterButtons, gameState);
}

function handleVictory(xpGain) {
  gainXP(xpGain, gameState, onLevelUp);
}

function initializeLanguageSelector() {
  const languageSelect = document.querySelector('#lang-select');
  if (!languageSelect) return;
  
  currentLanguage = gameState.selectedLanguage;
  languageSelect.value = currentLanguage;
  
  languageSelect.addEventListener('change', (event) => {
    currentLanguage = event.target.value;
    gameState.selectedLanguage = currentLanguage;
    updateAllCardNames();
    saveProgress(gameState);
  });
}

function updateAllCardNames() {
  const cardsContainer = document.querySelector('#cards');
  if (cardsContainer) {
    const ownedCards = getOwnedCardsList();
    
    while (cardsContainer.firstChild) {
      cardsContainer.removeChild(cardsContainer.firstChild);
    }
    
    if (ownedCards.length > 0) {
      renderCards(ownedCards, gameState, getDisplayName);
      applyPokedexFilters();
    } else {
      const emptyMsg = document.createElement('p');
      emptyMsg.style.gridColumn = '1 / -1';
      emptyMsg.style.textAlign = 'center';
      emptyMsg.style.color = '#ecf0f1';
      emptyMsg.style.padding = '3rem';
      emptyMsg.style.fontSize = '1.4rem';
      emptyMsg.style.fontWeight = '500';
      emptyMsg.style.background = 'rgba(0, 0, 0, 0.4)';
      emptyMsg.style.borderRadius = '12px';
      emptyMsg.style.backdropFilter = 'blur(10px)';
      emptyMsg.textContent = '📦 Aucun Pokémon dans votre collection.';
      const breakLine = document.createElement('br');
      emptyMsg.appendChild(breakLine);
      emptyMsg.appendChild(document.createTextNode('Achetez un booster pour commencer !'));
      cardsContainer.appendChild(emptyMsg);
    }
  }
  
  updateBattleTeamSlots();
}

function updateBattleTeamSlots() {
  const teamSlots = document.querySelectorAll('.team-slot');
  teamSlots.forEach(slot => {
    const pokemonId = slot.dataset.pokemonId;
    const isShiny = slot.dataset.isShiny === 'true';
    const slotName = slot.querySelector('.team-slot-name');
    
    if (pokemonId && slotName) {
      const pokemon = pokemons.find(poke => poke.pokedex_id === parseInt(pokemonId));
      if (pokemon) {
        const displayName = getDisplayName(pokemon, isShiny);
        slotName.textContent = displayName;
      }
    }
  });
}

function getDisplayName(entity, maybeIsShiny) {
  const hasNameObject = entity && entity.name && typeof entity.name === 'object';
  let baseName = '???';
  
  if (hasNameObject) {
    baseName = entity.name[currentLanguage] || entity.name.fr || entity.name.en || '???';
  } else {
    baseName = entity.name || '???';
  }
  
  const shinyFlag = typeof maybeIsShiny !== 'undefined' ? maybeIsShiny : !!entity.isShiny;
  return shinyFlag ? `✨ ${baseName}` : baseName;
}

function getCurrentLanguage() {
  return currentLanguage;
}

// Construit un objet "carte" cohérent à partir d'un pokémon de base et d'un flag shiny
function buildCardFromBase(basePokemon, isShiny) {
  if (!basePokemon) return null;
  if (isShiny) {
    return {
      ...basePokemon,
      isShiny: true,
      pokedex_id: `${basePokemon.pokedex_id}_shiny`,
      sprites: {
        regular: basePokemon.sprites.shiny || basePokemon.sprites.regular,
        shiny: basePokemon.sprites.shiny || basePokemon.sprites.regular
      },
      rareté: 4 // Les shiny sont au-dessus de légendaire (rareté 4)
    };
  }
  return { ...basePokemon, isShiny: false, pokedex_id: String(basePokemon.pokedex_id) };
}

// Reconstitue la liste des cartes possédées depuis l'inventaire (une entrée par variante)
function getOwnedCardsList() {
  const result = [];
  const seen = new Set();
  Object.keys(gameState.inventory).forEach(key => {
    if (!gameState.inventory[key]) return;
    if (seen.has(key)) return;
    seen.add(key);
    const isShiny = key.includes('_shiny');
    const idString = isShiny ? key.replace('_shiny', '') : key;
    const baseId = parseInt(idString, 10);
    const basePokemon = pokemons.find(p => p.pokedex_id === baseId);
    const card = buildCardFromBase(basePokemon, isShiny);
    if (card) result.push(card);
  });
  return result;
}

// Lancer le jeu au chargement de la page (voir listener plus bas avec logs)

/**
 * Active un écouteur pour le code Konami.
 * Séquence: ↑ ↑ ↓ ↓ ← → ← → B A
 * Effet: +1 000 000 points, mise à jour UI et sauvegarde (aucun affichage).
 */
function initializeKonamiCode() {
  const sequence = ['ArrowUp','ArrowUp','ArrowDown','ArrowDown','ArrowLeft','ArrowRight','ArrowLeft','ArrowRight','b','a'];
  let index = 0;
  document.addEventListener('keydown', (event) => {
    let key = event.key;
    // Normaliser pour accepter 'b' et 'B'
    if (!key.startsWith('Arrow')) {
      key = key.toLowerCase();
    }
    if (key === sequence[index]) {
      index++;
      if (index === sequence.length) {
        // Récompense silencieuse
        gameState.points += 1000000;
        const pointsDisplay = document.getElementById('points');
        if (pointsDisplay) pointsDisplay.textContent = gameState.points;
        updateAllUpgradeCards(gameState);
        saveProgress(gameState);
        index = 0;
      }
    } else {
      index = (key === sequence[0]) ? 1 : 0;
    }
  }, { capture: true });
}

document.addEventListener('DOMContentLoaded', () => {
  initializeGame();
  window.gameState = gameState;
  window.audioManager = audioManager;
  window.getCurrentLanguage = getCurrentLanguage;
});

