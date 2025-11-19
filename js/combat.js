let battleState = {
  active: false,
  playerTeam: [],
  enemyTeam: [],
  currentTurn: 'player', // 'player' | 'enemy' for JcBot, 'player1' | 'player2' for JcJ
  mode: 'pvb', // 'pvb' (JcBot) par défaut, 'pvp' (JcJ)
  turnCount: 0,
  battleLog: []
};

let enemyTeamManual = [];

function getPokemonDisplayName(pokemon, isShiny = false) {
  const currentLang = (typeof window !== 'undefined' && window.getCurrentLanguage) ? window.getCurrentLanguage() : 'fr';
  const baseName = pokemon.name?.[currentLang] || pokemon.name?.fr || pokemon.name?.en || pokemon.name || '???';
  return isShiny ? `✨ ${baseName}` : baseName;
}

export function initializeBattleSystem(gameState, pokemons, audioManager, onVictory) {
  const battleBtn = document.getElementById('start-battle-btn');
  const teamSlots = document.querySelectorAll('.team-slot');
  const teamSelection = document.getElementById('team-selection');
  
  if (!battleBtn || teamSlots.length === 0 || !teamSelection) return;
  
  let modeControls = document.getElementById('battle-mode-controls');
  if (!modeControls) {
    modeControls = document.createElement('div');
    modeControls.id = 'battle-mode-controls';
    modeControls.style.display = 'flex';
    modeControls.style.gap = '0.5rem';
    modeControls.style.alignItems = 'center';
    modeControls.style.margin = '0.5rem 0 0.5rem';
    
    const label = document.createElement('span');
    label.textContent = 'Mode :';
    label.style.opacity = '0.9';
    modeControls.appendChild(label);
    
  const btnPVB = document.createElement('button');
  btnPVB.type = 'button';
    btnPVB.textContent = 'JcBot';
    btnPVB.title = 'Joueur vs Bot';
    btnPVB.className = 'battle-action-btn';
    btnPVB.style.padding = '0.35rem 0.75rem';
    btnPVB.addEventListener('click', () => {
      battleState.mode = 'pvb';
      btnPVB.disabled = true;
      btnPVP.disabled = false;
      enemyBtn.style.display = 'none';
    });
    modeControls.appendChild(btnPVB);
    
  const btnPVP = document.createElement('button');
  btnPVP.type = 'button';
    btnPVP.textContent = 'JcJ';
    btnPVP.title = 'Joueur vs Joueur';
    btnPVP.className = 'battle-action-btn';
    btnPVP.style.padding = '0.35rem 0.75rem';
    btnPVP.addEventListener('click', () => {
      battleState.mode = 'pvp';
      btnPVB.disabled = false;
      btnPVP.disabled = true;
      enemyBtn.style.display = 'inline-flex';
    });
    modeControls.appendChild(btnPVP);
    
  const enemyBtn = document.createElement('button');
  enemyBtn.type = 'button';
    enemyBtn.id = 'enemy-team-config-btn';
    enemyBtn.textContent = 'Équipe adverse (JcJ)';
    enemyBtn.className = 'battle-action-btn';
    enemyBtn.style.padding = '0.35rem 0.75rem';
    enemyBtn.style.marginLeft = '0.5rem';
    enemyBtn.style.display = 'none';
    enemyBtn.addEventListener('click', () => openEnemyTeamSelector(gameState, pokemons));
    modeControls.appendChild(enemyBtn);
    
    btnPVB.disabled = true;
    teamSelection.insertBefore(modeControls, teamSelection.querySelector('.team-slots'));
  }
  
  initializeTeamSelection(teamSlots, gameState, pokemons);
  
  battleBtn.addEventListener('click', () => {
    const selectedTeam = getSelectedTeam(teamSlots, gameState, pokemons);
    if (selectedTeam.length !== 3) {
      showBattleMessage('Sélectionnez 3 Pokémon pour votre équipe !', 'error');
      return;
    }
    if (battleState.mode === 'pvp') {
      if (enemyTeamManual.length !== 3) {
        showBattleMessage("En JcJ, configurez d'abord l'équipe adverse (3 Pokémon)", 'error');
        return;
      }
    }
    startBattle(selectedTeam, gameState, pokemons, audioManager, onVictory);
  });
}

function initializeTeamSelection(teamSlots, gameState, pokemons) {
  teamSlots.forEach((slot, slotIndex) => {
    slot.addEventListener('click', () => {
      openPokemonSelector(slotIndex, teamSlots, gameState, pokemons);
    });
  });
}

/**
 * Ouvre le sélecteur de Pokémon pour un slot
 */
function openPokemonSelector(slotIndex, teamSlots, gameState, pokemons) {
  const modal = document.createElement('div');
  modal.className = 'pokemon-selector-modal';
  modal.style.position = 'fixed';
  modal.style.top = '0';
  modal.style.left = '0';
  modal.style.width = '100%';
  modal.style.height = '100%';
  modal.style.background = 'rgba(0,0,0,0.8)';
  modal.style.display = 'flex';
  modal.style.alignItems = 'center';
  modal.style.justifyContent = 'center';
  modal.style.zIndex = '1000';
  
  const content = document.createElement('div');
  content.style.background = '#1a1a2e';
  content.style.padding = '1.5rem';
  content.style.borderRadius = '12px';
  content.style.maxWidth = '800px';
  content.style.maxHeight = '80vh';
  content.style.overflowY = 'auto';
  content.style.border = '2px solid #e74c3c';
  
  const title = document.createElement('h3');
  title.textContent = 'Sélectionnez un Pokémon';
  title.style.marginBottom = '1rem';
  title.style.color = '#e74c3c';
  content.appendChild(title);
  
  const grid = document.createElement('div');
  grid.style.display = 'grid';
  grid.style.gridTemplateColumns = 'repeat(auto-fill, minmax(150px, 1fr))';
  grid.style.gap = '0.5rem';
  
  // Afficher uniquement les Pokémon possédés
  Object.keys(gameState.inventory).forEach(inventoryKey => {
    if (gameState.inventory[inventoryKey] === 0) return;
    
    const isShiny = inventoryKey.includes('_shiny');
    const pokemonId = parseInt(inventoryKey.replace('_shiny', ''), 10);
    const pokemon = pokemons.find(poke => poke.pokedex_id === pokemonId);
    if (!pokemon) return;
    const displayImg = isShiny ? (pokemon.sprites.shiny || pokemon.sprites.regular) : pokemon.sprites.regular;
    const displayName = getPokemonDisplayName(pokemon, isShiny);
    
    const pokemonCard = document.createElement('div');
    pokemonCard.style.padding = '0.75rem';
    pokemonCard.style.background = '#16213e';
    pokemonCard.style.borderRadius = '8px';
    pokemonCard.style.cursor = 'pointer';
    pokemonCard.style.border = '2px solid transparent';
    pokemonCard.style.transition = 'all 0.2s ease';
    pokemonCard.style.display = 'flex';
    pokemonCard.style.alignItems = 'center';
    pokemonCard.style.gap = '0.5rem';
    
    pokemonCard.addEventListener('mouseenter', () => {
      pokemonCard.style.borderColor = '#e74c3c';
      pokemonCard.style.transform = 'scale(1.05)';
    });
    
    pokemonCard.addEventListener('mouseleave', () => {
      pokemonCard.style.borderColor = 'transparent';
      pokemonCard.style.transform = 'scale(1)';
    });
    
  const pokemonImage = document.createElement('img');
  pokemonImage.src = displayImg;
    pokemonImage.style.width = '60px';
    pokemonImage.style.height = '60px';
    pokemonImage.style.objectFit = 'contain';
    pokemonImage.style.flexShrink = '0';
    
    const infoWrap = document.createElement('div');
    infoWrap.style.flex = '1';
    infoWrap.style.textAlign = 'left';
    
  const pokemonName = document.createElement('p');
  pokemonName.textContent = displayName;
    pokemonName.style.margin = '0 0 0.25rem 0';
    pokemonName.style.fontSize = '0.9rem';
    pokemonName.style.fontWeight = 'bold';
    if (isShiny) {
      pokemonName.style.color = '#ffd700';
    }
    
    // Afficher les stats du Pokémon (HP, ATK, DEF, VIT)
    const statsDiv = document.createElement('div');
    statsDiv.style.fontSize = '0.7rem';
    statsDiv.style.color = '#aaa';
    statsDiv.style.lineHeight = '1.3';
  const hpValue = calculatePokemonHP(pokemon);
  const atkValue = calculatePokemonAttack(pokemon);
  const defValue = calculatePokemonDefense(pokemon);
  const spdValue = calculatePokemonSpeed(pokemon);
  statsDiv.textContent = `HP ${hpValue}`;
  statsDiv.appendChild(document.createElement('br'));
  statsDiv.appendChild(document.createTextNode(`ATK ${atkValue} · DEF ${defValue} · VIT ${spdValue}`));
    
    infoWrap.appendChild(pokemonName);
    infoWrap.appendChild(statsDiv);
    pokemonCard.appendChild(pokemonImage);
    pokemonCard.appendChild(infoWrap);
    
    pokemonCard.addEventListener('click', () => {
      selectPokemonForSlot(slotIndex, pokemon, isShiny === true, teamSlots);
      document.body.removeChild(modal);
    });
    
    grid.appendChild(pokemonCard);
  });
  
  content.appendChild(grid);
  
  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.textContent = 'Fermer';
  closeBtn.style.marginTop = '1rem';
  closeBtn.style.padding = '0.5rem 1.5rem';
  closeBtn.style.background = '#e74c3c';
  closeBtn.style.border = 'none';
  closeBtn.style.borderRadius = '6px';
  closeBtn.style.color = 'white';
  closeBtn.style.cursor = 'pointer';
  closeBtn.addEventListener('click', () => {
    document.body.removeChild(modal);
  });
  content.appendChild(closeBtn);
  
  modal.appendChild(content);
  document.body.appendChild(modal);
}

/**
 * Sélectionne un Pokémon pour un slot
 */
function selectPokemonForSlot(slotIndex, pokemon, isShiny, teamSlots) {
  const slot = teamSlots[slotIndex];
  const slotImage = slot.querySelector('.team-slot-image');
  const slotName = slot.querySelector('.team-slot-name');
  
  if (slotImage) {
    const imgSrc = isShiny ? (pokemon.sprites?.shiny || pokemon.sprites?.regular) : (pokemon.sprites?.regular);
    slotImage.src = imgSrc;
    slotImage.style.display = 'block';
  }
  
  if (slotName) {
    const displayName = getPokemonDisplayName(pokemon, isShiny);
    slotName.textContent = displayName;
    slotName.style.color = isShiny ? '#ffd700' : '#ffffff';
  }
  
  slot.dataset.pokemonId = String(pokemon.pokedex_id);
  slot.dataset.isShiny = String(isShiny);
}

/**
 * Récupère l'équipe sélectionnée
 */
function getSelectedTeam(teamSlots, gameState, pokemons) {
  const team = [];
  teamSlots.forEach(slot => {
  const pokemonId = slot.dataset.pokemonId;
    const isShiny = slot.dataset.isShiny === 'true';
    
    if (pokemonId) {
      const pokemon = pokemons.find(poke => poke.pokedex_id === parseInt(pokemonId));
      if (pokemon) {
        const imageUrl = isShiny ? (pokemon.sprites?.shiny || pokemon.sprites?.regular) : (pokemon.sprites?.regular);
        const nameStr = getPokemonDisplayName(pokemon, isShiny);
        team.push({
          ...pokemon,
          name: nameStr,
          image: imageUrl,
          isShiny,
          currentHp: calculatePokemonHP(pokemon),
          maxHp: calculatePokemonHP(pokemon),
          attack: calculatePokemonAttack(pokemon),
          isStunned: false
        });
      }
    }
  });
  return team;
}

/**
 * Sélectionne l'équipe adverse pour le JcJ via une modale
 */
function openEnemyTeamSelector(gameState, pokemons) {
  const modal = document.createElement('div');
  modal.className = 'pokemon-selector-modal';
  Object.assign(modal.style, { position:'fixed', top:'0', left:'0', width:'100%', height:'100%', background:'rgba(0,0,0,0.8)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:'1000' });
  
  const content = document.createElement('div');
  Object.assign(content.style, { background:'#1a1a2e', padding:'1.25rem', borderRadius:'12px', maxWidth:'820px', maxHeight:'80vh', overflowY:'auto', border:'2px solid #e74c3c' });
  
  const title = document.createElement('h3');
  title.textContent = `Équipe adverse (JcJ) — sélectionnez 3 cartes (${enemyTeamManual.length}/3)`;
  title.style.color = '#e74c3c';
  content.appendChild(title);
  
  const grid = document.createElement('div');
  Object.assign(grid.style, { display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(150px, 1fr))', gap:'0.5rem' });
  
  // Créer un set pour éviter de choisir plus que l'inventaire possédé
  const owned = Object.keys(gameState.inventory).filter(k => (gameState.inventory[k] || 0) > 0);
  grid.addEventListener('click', (e) => {
    const card = e.target.closest('[data-enemy-poke]');
    if (!card) return;
    if (enemyTeamManual.length >= 3) return;
    const pid = Number(card.dataset.pid);
    const shiny = card.dataset.shiny === 'true';
    const pokemon = pokemons.find(p => p.pokedex_id === pid);
    if (!pokemon) return;
    enemyTeamManual.push({
      ...pokemon,
      name: getPokemonDisplayName(pokemon, shiny),
      image: shiny ? (pokemon.sprites?.shiny || pokemon.sprites?.regular) : (pokemon.sprites?.regular),
      isShiny: shiny,
      currentHp: calculatePokemonHP(pokemon),
      maxHp: calculatePokemonHP(pokemon),
      attack: calculatePokemonAttack(pokemon),
      isStunned: false
    });
    title.textContent = `Équipe adverse (JcJ) — sélectionnez 3 cartes (${enemyTeamManual.length}/3)`;
    card.style.outline = '2px solid #2ecc71';
    if (enemyTeamManual.length === 3) {
      setTimeout(() => document.body.removeChild(modal), 200);
    }
  });
  
  // Afficher les cartes possédées
  owned.forEach(inventoryKey => {
    const isShiny = inventoryKey.includes('_shiny');
    const pokemonId = parseInt(inventoryKey.replace('_shiny',''), 10);
    const poke = pokemons.find(p => p.pokedex_id === pokemonId);
    if (!poke) return;
    const displayImg = isShiny ? (poke.sprites?.shiny || poke.sprites?.regular) : poke.sprites?.regular;
    const displayName = getPokemonDisplayName(poke, isShiny);
    const card = document.createElement('div');
    Object.assign(card.style, { padding:'0.75rem', background:'#16213e', borderRadius:'8px', cursor:'pointer', border:'2px solid transparent', transition:'all 0.2s ease', display:'flex', alignItems:'center', gap:'0.5rem' });
    card.dataset.enemyPoke = '1';
    card.dataset.pid = String(pokemonId);
    card.dataset.shiny = String(isShiny);
    
    const image = document.createElement('img');
    image.src = displayImg; image.style.width = '60px'; image.style.height = '60px'; image.style.objectFit = 'contain'; image.style.flexShrink = '0';
    const infoWrap = document.createElement('div');
    infoWrap.style.flex = '1'; infoWrap.style.textAlign = 'left';
    const name = document.createElement('p');
    name.textContent = displayName; name.style.margin = '0 0 0.25rem 0'; name.style.fontSize = '0.9rem'; name.style.fontWeight = 'bold'; if (isShiny) name.style.color = '#ffd700';
    const stats = document.createElement('div');
    stats.style.fontSize = '0.7rem'; stats.style.color = '#aaa'; stats.style.lineHeight = '1.3';
  const hpValue = calculatePokemonHP(poke);
  const atkValue = calculatePokemonAttack(poke);
  const defValue = calculatePokemonDefense(poke);
  const spdValue = calculatePokemonSpeed(poke);
  stats.textContent = `HP ${hpValue}`;
  stats.appendChild(document.createElement('br'));
  stats.appendChild(document.createTextNode(`ATK ${atkValue} · DEF ${defValue} · VIT ${spdValue}`));
    infoWrap.appendChild(name); infoWrap.appendChild(stats);
    card.appendChild(image); card.appendChild(infoWrap);
    grid.appendChild(card);
  });
  content.appendChild(grid);
  
  const footer = document.createElement('div');
  footer.style.marginTop = '0.75rem';
  const resetBtn = document.createElement('button');
  resetBtn.type = 'button';
  resetBtn.textContent = 'Réinitialiser';
  resetBtn.className = 'battle-action-btn';
  resetBtn.addEventListener('click', () => { enemyTeamManual = []; title.textContent = 'Équipe adverse (JcJ) — sélectionnez 3 cartes (0/3)'; [...grid.children].forEach(child => child.style.outline=''); });
  const close = document.createElement('button');
  close.type = 'button';
  close.textContent = 'Fermer';
  close.className = 'battle-action-btn';
  close.style.marginLeft = '0.5rem';
  close.addEventListener('click', () => document.body.removeChild(modal));
  footer.appendChild(resetBtn); footer.appendChild(close);
  content.appendChild(footer);
  
  modal.appendChild(content);
  document.body.appendChild(modal);
}

/**
 * Calcule les HP d'un Pokémon
 */
function calculatePokemonHP(pokemon) {
  // Utilise la rareté numérique: 1 (commun), 2 (rare), 3 (légendaire), 4 (shiny légendaire)
  switch (pokemon.rareté) {
    case 1: return 100;
    case 2: return 150;
    case 3: return 250;
    case 4: return 300; // shiny boost
    default: return 100;
  }
}

/**
 * Calcule l'attaque d'un Pokémon
 */
function calculatePokemonAttack(pokemon) {
  switch (pokemon.rareté) {
    case 1: return 15;
    case 2: return 25;
    case 3: return 40;
    case 4: return 55; // shiny boost
    default: return 15;
  }
}

/**
 * Calcule la défense d'un Pokémon
 */
function calculatePokemonDefense(pokemon) {
  switch (pokemon.rareté) {
    case 1: return 10;
    case 2: return 18;
    case 3: return 30;
    case 4: return 42; // shiny boost
    default: return 10;
  }
}

/**
 * Calcule la vitesse d'un Pokémon
 */
function calculatePokemonSpeed(pokemon) {
  switch (pokemon.rareté) {
    case 1: return 12;
    case 2: return 20;
    case 3: return 35;
    case 4: return 48; // shiny boost
    default: return 12;
  }
}

/**
 * Démarre un combat
 */
function startBattle(playerTeam, gameState, pokemons, audioManager, onVictory) {
  // Déterminer l'équipe ennemie selon le mode
  const enemyTeam = (battleState.mode === 'pvp' && enemyTeamManual.length === 3)
    ? enemyTeamManual.map(p => ({ ...p }))
    : generateEnemyTeam(pokemons);
  
  battleState = {
    active: true,
    playerTeam: playerTeam.map(pokemon => ({ ...pokemon })),
    enemyTeam: enemyTeam,
    currentTurn: (battleState.mode === 'pvp') ? (Math.random() < 0.5 ? 'player' : 'enemy') : 'player',
    mode: battleState.mode,
    turnCount: 0,
    battleLog: []
  };
  
  // Afficher l'écran de combat
  displayBattleScreen(battleState, gameState, audioManager, onVictory);
  
  if (audioManager) {
    // Son de bataille (pas de fichier battle_start, on peut utiliser victory ou rien)
    // audioManager.play('victory');
  }
  
  addBattleLog('Le combat commence !');
}

/**
 * Génère une équipe ennemie aléatoire
 */
function generateEnemyTeam(pokemons) {
  const team = [];
  const commonPokemons = pokemons.filter(pokemon => pokemon.rareté === 1);
  const rarePokemons = pokemons.filter(pokemon => pokemon.rareté === 2);
  const legendaryPokemons = pokemons.filter(pokemon => pokemon.rareté === 3);
  
  for (let index = 0; index < 3; index++) {
    const randomValue = Math.random();
    let pokemon;
    
    if (randomValue < 0.6 && commonPokemons.length) {
      pokemon = commonPokemons[Math.floor(Math.random() * commonPokemons.length)];
    } else if (randomValue < 0.9 && rarePokemons.length) {
      pokemon = rarePokemons[Math.floor(Math.random() * rarePokemons.length)];
    } else if (legendaryPokemons.length) {
      pokemon = legendaryPokemons[Math.floor(Math.random() * legendaryPokemons.length)];
    } else if (rarePokemons.length) {
      pokemon = rarePokemons[Math.floor(Math.random() * rarePokemons.length)];
    } else if (commonPokemons.length) {
      pokemon = commonPokemons[Math.floor(Math.random() * commonPokemons.length)];
    } else {
      pokemon = pokemons[Math.floor(Math.random() * pokemons.length)];
    }
    
    team.push({
      ...pokemon,
      name: getPokemonDisplayName(pokemon, false),
      image: pokemon.sprites?.regular,
      isShiny: false,
      currentHp: calculatePokemonHP(pokemon),
      maxHp: calculatePokemonHP(pokemon),
      attack: calculatePokemonAttack(pokemon),
      isStunned: false
    });
  }
  
  return team;
}

/**
 * Affiche l'écran de combat
 */
function displayBattleScreen(battle, gameState, audioManager, onVictory) {
  const battleContainer = document.getElementById('battle-screen');
  if (!battleContainer) return;
  
  battleContainer.style.display = 'block';
  
  // Vider le conteneur
  while (battleContainer.firstChild) {
    battleContainer.removeChild(battleContainer.firstChild);
  }
  
  // Créer l'interface de combat
  const battleArea = document.createElement('div');
  battleArea.className = 'battle-area';
  
  // Équipes
  const teams = document.createElement('div');
  teams.style.display = 'flex';
  teams.style.justifyContent = 'space-between';
  teams.style.marginBottom = '1rem';
  
  const playerSide = createTeamDisplay(battle.playerTeam, 'Votre équipe');
  const enemySide = createTeamDisplay(battle.enemyTeam, 'Équipe ennemie');
  
  teams.appendChild(playerSide);
  teams.appendChild(enemySide);
  battleArea.appendChild(teams);
  
  // Indicateur de tour
  const turnInfo = document.createElement('div');
  turnInfo.style.textAlign = 'center';
  turnInfo.style.margin = '0.5rem 0';
  turnInfo.textContent = (battle.mode === 'pvp')
    ? (battle.currentTurn === 'player' ? 'Tour: Joueur 1' : 'Tour: Joueur 2')
    : (battle.currentTurn === 'player' ? 'Votre tour' : "Tour de l'adversaire");
  battleArea.appendChild(turnInfo);

  // Actions de combat
  const actions = document.createElement('div');
  actions.className = 'battle-actions';
  actions.style.marginTop = '1rem';
  
  const actingSide = battle.currentTurn; // 'player' or 'enemy'
  const teamForButtons = (actingSide === 'player') ? battle.playerTeam : battle.enemyTeam;
  const isHumanTurn = (battle.mode === 'pvp') || (battle.mode === 'pvb' && actingSide === 'player');
  
  if (isHumanTurn) {
    teamForButtons.forEach((pokemon, index) => {
      if (pokemon.currentHp > 0) {
        // Conteneur pour ce Pokémon
        const pokemonActionGroup = document.createElement('div');
        pokemonActionGroup.style.marginBottom = '1rem';
        pokemonActionGroup.style.padding = '0.75rem';
        pokemonActionGroup.style.background = 'rgba(22, 33, 62, 0.5)';
        pokemonActionGroup.style.borderRadius = '8px';
        pokemonActionGroup.style.border = '1px solid rgba(231, 76, 60, 0.3)';
        
        // En-tête avec nom et HP
        const header = document.createElement('div');
        header.style.marginBottom = '0.5rem';
        header.style.fontWeight = 'bold';
        header.style.fontSize = '1rem';
        header.style.color = '#e74c3c';
        header.textContent = `${pokemon.name} (${pokemon.currentHp}/${pokemon.maxHp} HP)`;
        pokemonActionGroup.appendChild(header);
        
        // Conteneur des boutons d'action
        const btnRow = document.createElement('div');
        btnRow.style.display = 'flex';
        btnRow.style.gap = '0.5rem';
        btnRow.style.flexWrap = 'wrap';
        
        const attackBtn = document.createElement('button');
        attackBtn.type = 'button';
        attackBtn.appendChild(document.createTextNode('⚔️ Attaquer'));
        attackBtn.appendChild(document.createElement('br'));
        const attackSub = document.createElement('small');
        attackSub.style.fontSize = '0.75rem';
        attackSub.style.opacity = '0.8';
        attackSub.textContent = 'Dégâts directs';
        attackBtn.appendChild(attackSub);
        attackBtn.className = 'battle-action-btn';
        attackBtn.style.flex = '1';
        attackBtn.style.minWidth = '110px';
        attackBtn.style.background = 'linear-gradient(145deg, #e74c3c, #c0392b)';
        attackBtn.style.padding = '0.6rem';
        attackBtn.addEventListener('click', (e) => {
          e.preventDefault();
          executeTurn(actingSide, index, 'attack', battle, gameState, audioManager, onVictory);
        });
        btnRow.appendChild(attackBtn);
        
        const stunBtn = document.createElement('button');
        stunBtn.type = 'button';
        stunBtn.appendChild(document.createTextNode('🌀 Étourdir'));
        stunBtn.appendChild(document.createElement('br'));
        const stunSub = document.createElement('small');
        stunSub.style.fontSize = '0.75rem';
        stunSub.style.opacity = '0.8';
        stunSub.textContent = 'Skip tour (30%)';
        stunBtn.appendChild(stunSub);
        stunBtn.className = 'battle-action-btn';
        stunBtn.style.flex = '1';
        stunBtn.style.minWidth = '110px';
        stunBtn.style.background = 'linear-gradient(145deg, #f39c12, #e67e22)';
        stunBtn.style.padding = '0.6rem';
        stunBtn.addEventListener('click', (e) => {
          e.preventDefault();
          executeTurn(actingSide, index, 'stun', battle, gameState, audioManager, onVictory);
        });
        btnRow.appendChild(stunBtn);
        
        if (pokemon.currentHp < pokemon.maxHp) {
          const healBtn = document.createElement('button');
          healBtn.type = 'button';
          healBtn.appendChild(document.createTextNode('💚 Régénérer'));
          healBtn.appendChild(document.createElement('br'));
          const healSub = document.createElement('small');
          healSub.style.fontSize = '0.75rem';
          healSub.style.opacity = '0.8';
          healSub.textContent = '+25% HP max';
          healBtn.appendChild(healSub);
          healBtn.className = 'battle-action-btn';
          healBtn.style.flex = '1';
          healBtn.style.minWidth = '110px';
          healBtn.style.background = 'linear-gradient(145deg, #27ae60, #229954)';
          healBtn.style.padding = '0.6rem';
          healBtn.addEventListener('click', (e) => {
            e.preventDefault();
            executeTurn(actingSide, index, 'heal', battle, gameState, audioManager, onVictory);
          });
          btnRow.appendChild(healBtn);
        } else {
          const healBtn = document.createElement('button');
          healBtn.type = 'button';
          healBtn.appendChild(document.createTextNode('💚 Régénérer'));
          healBtn.appendChild(document.createElement('br'));
          const healFullSub = document.createElement('small');
          healFullSub.style.fontSize = '0.75rem';
          healFullSub.style.opacity = '0.8';
          healFullSub.textContent = 'HP pleins';
          healBtn.appendChild(healFullSub);
          healBtn.className = 'battle-action-btn';
          healBtn.style.flex = '1';
          healBtn.style.minWidth = '110px';
          healBtn.style.background = 'linear-gradient(145deg, #555, #444)';
          healBtn.style.padding = '0.6rem';
          healBtn.style.opacity = '0.5';
          healBtn.style.cursor = 'not-allowed';
          healBtn.disabled = true;
          btnRow.appendChild(healBtn);
        }
        
        pokemonActionGroup.appendChild(btnRow);
        actions.appendChild(pokemonActionGroup);
      }
    });
  } else {
    // Tour du bot: déclencher automatiquement
    setTimeout(() => enemyAutoTurn(battle, gameState, audioManager, onVictory), 650);
  }
  
  battleArea.appendChild(actions);
  
  // Log de combat
  const log = document.createElement('div');
  log.id = 'battle-log';
  log.className = 'battle-log';
  log.style.marginTop = '1rem';
  log.style.padding = '1rem';
  log.style.background = '#16213e';
  log.style.borderRadius = '8px';
  log.style.maxHeight = '200px';
  log.style.overflowY = 'auto';
  battleArea.appendChild(log);
  
  battleContainer.appendChild(battleArea);
  
  updateBattleLog();
}

/**
 * Crée l'affichage d'une équipe
 */
function createTeamDisplay(team, title) {
  const container = document.createElement('div');
  container.style.flex = '1';
  container.style.padding = '1rem';
  
  const heading = document.createElement('h4');
  heading.textContent = title;
  heading.style.marginBottom = '0.5rem';
  container.appendChild(heading);
  
  team.forEach((pokemon, index) => {
    const pokemonDiv = document.createElement('div');
    pokemonDiv.className = 'battle-pokemon';
    pokemonDiv.id = `battle-pokemon-${title.includes('Votre') ? 'player' : 'enemy'}-${index}`;
    pokemonDiv.style.marginBottom = '0.5rem';
    pokemonDiv.style.padding = '0.5rem';
    pokemonDiv.style.background = pokemon.currentHp > 0 ? '#1a1a2e' : '#555';
    pokemonDiv.style.borderRadius = '6px';
    pokemonDiv.style.display = 'flex';
    pokemonDiv.style.alignItems = 'center';
    pokemonDiv.style.gap = '0.5rem';
    
  const image = document.createElement('img');
  const imgSrc = pokemon.image || (pokemon.isShiny ? (pokemon.sprites?.shiny || pokemon.sprites?.regular) : (pokemon.sprites?.regular));
  image.src = imgSrc;
    image.style.width = '40px';
    image.style.height = '40px';
    image.style.objectFit = 'contain';
    pokemonDiv.appendChild(image);
    
    const info = document.createElement('div');
    info.style.flex = '1';
    
    const name = document.createElement('div');
    name.textContent = pokemon.name;
    name.style.fontWeight = 'bold';
    info.appendChild(name);
    
    const hpBar = document.createElement('div');
    hpBar.style.width = '100%';
    hpBar.style.height = '8px';
    hpBar.style.background = '#333';
    hpBar.style.borderRadius = '4px';
    hpBar.style.overflow = 'hidden';
    hpBar.style.marginTop = '0.25rem';
    
    const hpFill = document.createElement('div');
    hpFill.id = `hp-bar-${title.includes('Votre') ? 'player' : 'enemy'}-${index}`;
    hpFill.style.width = `${(pokemon.currentHp / pokemon.maxHp) * 100}%`;
    hpFill.style.height = '100%';
    hpFill.style.background = pokemon.currentHp > pokemon.maxHp * 0.5 ? '#2ecc71' : pokemon.currentHp > pokemon.maxHp * 0.2 ? '#f39c12' : '#e74c3c';
    hpFill.style.transition = 'width 0.3s ease';
    hpBar.appendChild(hpFill);
    
    info.appendChild(hpBar);
    
    const hpText = document.createElement('div');
    hpText.id = `hp-text-${title.includes('Votre') ? 'player' : 'enemy'}-${index}`;
    hpText.textContent = `${pokemon.currentHp}/${pokemon.maxHp} HP`;
    hpText.style.fontSize = '0.8rem';
    hpText.style.marginTop = '0.25rem';
    info.appendChild(hpText);
    
    pokemonDiv.appendChild(info);
    container.appendChild(pokemonDiv);
  });
  
  return container;
}

/**
 * Exécute un tour de combat (action: 'attack', 'stun', 'heal')
 */
function executeTurn(side, actorIndex, action, battle, gameState, audioManager, onVictory) {
  if (!battle.active) return;
  const isPlayerSide = side === 'player';
  const actingTeam = isPlayerSide ? battle.playerTeam : battle.enemyTeam;
  const targetTeam = isPlayerSide ? battle.enemyTeam : battle.playerTeam;

  const actor = actingTeam[actorIndex];
  const aliveTargets = targetTeam.filter(p => p.currentHp > 0);
  
  if (!actor || actor.currentHp <= 0) return;

  // Incrémenter le compteur de tours
  battle.turnCount++;

  // Vérifier stun: si stunné, passer le tour et libérer le stun
  if (actor.isStunned) {
    actor.isStunned = false;
    addBattleLog(`😵 ${actor.name} est étourdi et passe son tour !`);
    battle.currentTurn = isPlayerSide ? 'enemy' : 'player';
    displayBattleScreen(battle, gameState, audioManager, onVictory);
    return;
  }

  if (aliveTargets.length === 0) {
    endBattle(isPlayerSide, battle, gameState, audioManager, onVictory);
    return;
  }

  const target = aliveTargets[Math.floor(Math.random() * aliveTargets.length)];
  const targetIndex = targetTeam.indexOf(target);

  if (action === 'heal') {
    // Régénération: 20% de chance
    const healAmount = Math.floor(actor.maxHp * 0.25);
    actor.currentHp = Math.min(actor.maxHp, actor.currentHp + healAmount);
    addBattleLog(`💚 ${actor.name} régénère ${healAmount} PV ! (${actor.currentHp}/${actor.maxHp})`);
    updatePokemonDisplay(isPlayerSide ? 'player' : 'enemy', actorIndex, actor);
  } else if (action === 'stun') {
    // Tentative d'étourdissement: 30% de chance de base
    const stunChance = 30;
    const isStunSuccessful = Math.random() * 100 <= stunChance;
    addBattleLog(`${actor.name} tente d'étourdir ${target.name} !`);
    if (isStunSuccessful) {
      target.isStunned = true;
      addBattleLog(`🌟 ${target.name} est étourdi et passera son prochain tour !`);
    } else {
      addBattleLog(`❌ L'étourdissement a échoué !`);
    }
  } else {
    // Attaque normale: 50% de chance (action par défaut)
    const effectiveAtk = actor.attack;
    const randomFactor = Math.random() * 0.3 + 0.85; // 0.85–1.15
    let damage = Math.max(1, Math.floor(effectiveAtk * randomFactor));
    
    // Coup critique 10%
    const isCrit = Math.random() < 0.1;
    if (isCrit) {
      damage = Math.floor(damage * 1.5);
      addBattleLog(`${actor.name} attaque ${target.name} pour ${damage} dégâts ! 🎯 Coup critique !`);
    } else {
      addBattleLog(`${actor.name} attaque ${target.name} pour ${damage} dégâts !`);
    }
    
    target.currentHp = Math.max(0, target.currentHp - damage);
    updatePokemonDisplay(isPlayerSide ? 'enemy' : 'player', targetIndex, target);
    
    if (audioManager) audioManager.play('purchase');
  }

  // Victoire/défaite
  if (targetTeam.every(p => p.currentHp <= 0)) {
    endBattle(isPlayerSide, battle, gameState, audioManager, onVictory);
    return;
  }

  // Changer de tour
  battle.currentTurn = isPlayerSide ? 'enemy' : 'player';
  displayBattleScreen(battle, gameState, audioManager, onVictory);
}

/**
 * Tour de l'ennemi
 */
function enemyAutoTurn(battle, gameState, audioManager, onVictory) {
  // Un seul ennemi joue par tour en JcBot
  const aliveEnemies = battle.enemyTeam.filter(p => p.currentHp > 0);
  const alivePlayers = battle.playerTeam.filter(p => p.currentHp > 0);
  if (aliveEnemies.length === 0 || alivePlayers.length === 0) {
    endBattle(alivePlayers.length > 0, battle, gameState, audioManager, onVictory);
    return;
  }
  const actingEnemy = aliveEnemies[Math.floor(Math.random() * aliveEnemies.length)];
  const actorIndex = battle.enemyTeam.indexOf(actingEnemy);
  
  // Probabilités: 50% attaque, 30% stun, 20% heal
  const actionRoll = Math.random();
  let action = 'attack';
  if (actionRoll < 0.2 && actingEnemy.currentHp < actingEnemy.maxHp) {
    action = 'heal';
  } else if (actionRoll < 0.5) {
    action = 'stun';
  }
  
  executeTurn('enemy', actorIndex, action, battle, gameState, audioManager, onVictory);
}

/**
 * Met à jour l'affichage d'un Pokémon
 */
function updatePokemonDisplay(side, index, pokemon) {
  const hpBar = document.getElementById(`hp-bar-${side}-${index}`);
  const hpText = document.getElementById(`hp-text-${side}-${index}`);
  
  if (hpBar) {
    const hpPercent = (pokemon.currentHp / pokemon.maxHp) * 100;
    hpBar.style.width = `${hpPercent}%`;
    hpBar.style.background = hpPercent > 50 ? '#2ecc71' : hpPercent > 20 ? '#f39c12' : '#e74c3c';
  }
  
  if (hpText) {
    hpText.textContent = `${pokemon.currentHp}/${pokemon.maxHp} HP`;
  }
}

/**
 * Termine le combat
 */
function endBattle(victory, battle, gameState, audioManager, onVictory) {
  battle.active = false;
  
  if (victory) {
    // Calculer l'XP et les points en fonction du nombre de tours
    // Formule: plus le combat dure longtemps, plus on gagne de récompenses
    const baseXP = 30;
    const xpTurnBonus = Math.floor(battle.turnCount * 2);
    const xpGain = baseXP + xpTurnBonus;
    
    const basePoints = 2000;
    const turnBonus = Math.floor(battle.turnCount * 150);
    const pointsGain = basePoints + turnBonus;
    
    // En JcJ, afficher victoire du joueur actif; en JcBot, victoire du joueur
    if (battle.mode === 'pvp') {
      const winnerName = battle.currentTurn === 'player' ? 'Joueur 1' : 'Joueur 2';
      addBattleLog(`🎉 Victoire de ${winnerName} en ${battle.turnCount} coups !`);
    } else {
      addBattleLog(`🎉 Victoire en ${battle.turnCount} coups ! Vous gagnez ${xpGain} XP et ${pointsGain} points !`);
    }
    
    gameState.points += pointsGain;
    gameState.totalVictories++;
    
    if (onVictory) {
      onVictory(xpGain);
    }
    
    if (audioManager) {
      audioManager.play('victory');
    }
  } else {
    if (battle.mode === 'pvp') {
      const loserName = battle.currentTurn === 'player' ? 'Joueur 1' : 'Joueur 2';
      const winnerName = battle.currentTurn === 'player' ? 'Joueur 2' : 'Joueur 1';
      addBattleLog(`🎉 Victoire de ${winnerName} ! ${loserName} a perdu.`);
    } else {
      addBattleLog('💀 Défaite... Réessayez avec une meilleure équipe !');
    }
    
    if (audioManager) {
      audioManager.play('defeat');
    }
  }
  
  // Bouton pour fermer
  setTimeout(() => {
  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
    closeBtn.textContent = victory ? 'Continuer' : 'Retour';
    closeBtn.className = 'battle-action-btn';
    closeBtn.style.marginTop = '1rem';
    closeBtn.addEventListener('click', () => {
      const battleContainer = document.getElementById('battle-screen');
      if (battleContainer) {
        battleContainer.style.display = 'none';
      }
    });
    
    const battleLog = document.getElementById('battle-log');
    if (battleLog) {
      battleLog.appendChild(closeBtn);
    }
  }, 1000);
}

/**
 * Ajoute un message au log de combat
 */
function addBattleLog(message) {
  battleState.battleLog.push(message);
  updateBattleLog();
}

/**
 * Met à jour l'affichage du log de combat
 */
function updateBattleLog() {
  const log = document.getElementById('battle-log');
  if (!log) return;
  
  // Vider le log
  while (log.firstChild) {
    log.removeChild(log.firstChild);
  }
  
  battleState.battleLog.forEach(message => {
    const logEntry = document.createElement('div');
    logEntry.textContent = message;
    logEntry.style.padding = '0.25rem 0';
    logEntry.style.borderBottom = '1px solid #333';
    log.appendChild(logEntry);
  });
}

/**
 * Affiche un message de combat
 */
function showBattleMessage(message, type = 'info') {
  const messageDiv = document.createElement('div');
  messageDiv.textContent = message;
  messageDiv.style.position = 'fixed';
  messageDiv.style.top = '20px';
  messageDiv.style.left = '50%';
  messageDiv.style.transform = 'translateX(-50%)';
  messageDiv.style.padding = '1rem 2rem';
  messageDiv.style.background = type === 'error' ? '#e74c3c' : '#2ecc71';
  messageDiv.style.color = 'white';
  messageDiv.style.borderRadius = '8px';
  messageDiv.style.zIndex = '2000';
  messageDiv.style.boxShadow = '0 4px 12px rgba(0,0,0,0.3)';
  
  document.body.appendChild(messageDiv);
  
  setTimeout(() => {
    if (document.body.contains(messageDiv)) {
      document.body.removeChild(messageDiv);
    }
  }, 3000);
}

export { battleState };
