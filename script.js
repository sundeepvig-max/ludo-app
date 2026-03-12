const BOARD_PATH = [
    // Starting path for Red (0) going clockwise around
    {r:6,c:1}, {r:6,c:2}, {r:6,c:3}, {r:6,c:4}, {r:6,c:5},
    {r:5,c:6}, {r:4,c:6}, {r:3,c:6}, {r:2,c:6}, {r:1,c:6}, {r:0,c:6},
    {r:0,c:7}, {r:0,c:8}, // enter green quarter
    {r:1,c:8}, {r:2,c:8}, {r:3,c:8}, {r:4,c:8}, {r:5,c:8},
    {r:6,c:9}, {r:6,c:10}, {r:6,c:11}, {r:6,c:12}, {r:6,c:13}, {r:6,c:14},
    {r:7,c:14}, {r:8,c:14}, // enter yellow quarter
    {r:8,c:13}, {r:8,c:12}, {r:8,c:11}, {r:8,c:10}, {r:8,c:9},
    {r:9,c:8}, {r:10,c:8}, {r:11,c:8}, {r:12,c:8}, {r:13,c:8}, {r:14,c:8},
    {r:14,c:7}, {r:14,c:6}, // enter blue quarter
    {r:13,c:6}, {r:12,c:6}, {r:11,c:6}, {r:10,c:6}, {r:9,c:6},
    {r:8,c:5}, {r:8,c:4}, {r:8,c:3}, {r:8,c:2}, {r:8,c:1}, {r:8,c:0},
    {r:7,c:0} // ending right before red start
];

// Map 0:Green, 1:Yellow, 2:Blue, 3:Red
const COLORS = ['green', 'yellow', 'blue', 'red'];
const COLOR_CLASSES = ['t-0', 't-1', 't-2', 't-3'];
const STAR_INDEXES = [0, 8, 13, 21, 26, 34, 39, 47];
const START_INDEXES = [0, 13, 26, 39];

// Home paths mapped to new classic layout
const HOME_PATHS = {
    0: [{r:7,c:1}, {r:7,c:2}, {r:7,c:3}, {r:7,c:4}, {r:7,c:5}], // Green (Left)
    1: [{r:1,c:7}, {r:2,c:7}, {r:3,c:7}, {r:4,c:7}, {r:5,c:7}], // Yellow (Top)
    2: [{r:7,c:13}, {r:7,c:12}, {r:7,c:11}, {r:7,c:10}, {r:7,c:9}], // Blue (Right)
    3: [{r:13,c:7}, {r:12,c:7}, {r:11,c:7}, {r:10,c:7}, {r:9,c:7}], // Red (Bottom)
};

// UI Elements
const setupScreen = document.getElementById('setup-screen');
const gameScreen = document.getElementById('game-screen');
const victoryScreen = document.getElementById('victory-screen');
const selectBtns = document.querySelectorAll('.btn-select');
const startBtn = document.getElementById('start-game');
const turnIndicator = document.getElementById('turn-indicator');
const gameStatus = document.getElementById('game-status');
const dice = document.getElementById('dice');
const diceContainer = document.getElementById('dice-container');

// Game State
let humanPlayersCount = 1;
let players = []; // 0=Red, 1=Green, 2=Yellow, 3=Blue
let turn = 0;
let diceValue = null;
let state = 'waiting_roll'; // waiting_roll, rolling, waiting_move, moving
let boardCells = {}; // coordinate -> elements list

class Token {
    constructor(id, colorIdx) {
        this.id = id;
        this.colorIdx = colorIdx;
        this.position = -1; // -1: base, 0-50: path, 100-104: home stretch, 999: Home
        
        this.el = document.createElement('div');
        this.el.className = `token ${COLOR_CLASSES[colorIdx]}`;
        this.el.dataset.id = id;
        this.el.dataset.color = colorIdx;
        
        this.el.addEventListener('click', () => {
            if (state === 'waiting_move' && turn === this.colorIdx && !players[this.colorIdx].isAi) {
                if (this.canMove(diceValue)) {
                    makeMove(this);
                }
            }
        });
    }

    canMove(steps) {
        if (this.position === 999) return false;
        if (this.position === -1) return steps === 6;
        
        // Calculate relative position based on color
        let currentRelPos = this.getRelativePosition();
        if (currentRelPos + steps > 56) return false; // Needs exact roll to get in home
        return true;
    }

    getRelativePosition() {
        if (this.position === -1) return -1;
        if (this.position === 999) return 999;
        if (this.position >= 100) return 51 + (this.position - 100);
        
        let startIdx = START_INDEXES[this.colorIdx];
        let relPos = this.position - startIdx;
        if (relPos < 0) relPos += 52;
        return relPos;
    }
}

// Setup the Board UI
function initBoard() {
    const board = document.getElementById('ludo-board');
    board.innerHTML = '';
    boardCells = {};

    // Bases
    for(let i=0; i<4; i++) {
        let base = document.createElement('div');
        base.className = `base-${i}`;
        
        // Add listener to roll dice when clicking own base
        base.addEventListener('click', () => {
            if (turn === i) attemptRoll();
        });

        let inner = document.createElement('div');
        inner.className = 'base-inner';
        
        for(let j=0; j<4; j++) {
            let slot = document.createElement('div');
            slot.className = 'base-slot';
            slot.id = `base-${i}-${j}`;
            inner.appendChild(slot);
        }
        base.appendChild(inner);
        board.appendChild(base);
    }

    // Grid cells
    for(let r=0; r<15; r++) {
        for(let c=0; c<15; c++) {
            // Skip bases and center
            if ((r<6 && c<6) || (r<6 && c>8) || (r>8 && c<6) || (r>8 && c>8)) continue;
            if (r>=6 && r<=8 && c>=6 && c<=8) continue;

            let cell = document.createElement('div');
            cell.className = 'cell';
            cell.id = `cell-${r}-${c}`;
            cell.style.gridArea = `${r+1} / ${c+1} / ${r+2} / ${c+2}`;

            board.appendChild(cell);
            boardCells[`${r},${c}`] = cell;
        }
    }

    // Center Home
    let center = document.createElement('div');
    center.className = 'home-center';
    center.innerHTML = `
        <div class="red-triangle"></div>
        <div class="green-triangle"></div>
        <div class="yellow-triangle"></div>
        <div class="blue-triangle"></div>
    `;
    board.appendChild(center);

    // Decorate Paths
    BOARD_PATH.forEach((pos, idx) => {
        let cell = boardCells[`${pos.r},${pos.c}`];
        if (STAR_INDEXES.includes(idx)) cell.classList.add('safe');
        if (idx === START_INDEXES[0]) cell.classList.add('red-start');
        if (idx === START_INDEXES[1]) cell.classList.add('green-start');
        if (idx === START_INDEXES[2]) cell.classList.add('yellow-start');
        if (idx === START_INDEXES[3]) cell.classList.add('blue-start');
    });

    Object.keys(HOME_PATHS).forEach(colorIdx => {
        HOME_PATHS[colorIdx].forEach(pos => {
            boardCells[`${pos.r},${pos.c}`].classList.add(`${COLORS[colorIdx]}-path`);
        });
    });

    // Add starting arrows
    boardCells['6,0'].classList.add('green-arrow-cell');
    boardCells['0,8'].classList.add('yellow-arrow-cell');
    boardCells['8,14'].classList.add('blue-arrow-cell');
    boardCells['14,6'].classList.add('red-arrow-cell');
}

// Player Selection Events
selectBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        selectBtns.forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
        humanPlayersCount = parseInt(btn.dataset.players);
        startBtn.disabled = false;
    });
});

startBtn.addEventListener('click', startGame);

function startGame() {
    setupScreen.classList.remove('active');
    gameScreen.classList.add('active');
    
    initBoard();

    // Initialize Players & Tokens
    players = [];
    for(let i=0; i<4; i++) {
        players.push({
            id: i,
            isAi: i >= humanPlayersCount,
            tokens: [],
            homeCount: 0
        });

        // Set Badges
        const badge = document.querySelector(`#card-${i} .ai-badge`);
        if(players[i].isAi) badge.style.display = 'inline-block';
        else badge.style.display = 'none';

        for(let j=0; j<4; j++) {
            let t = new Token(`${i}-${j}`, i);
            players[i].tokens.push(t);
            placeInBase(t, j);
        }
    }

    turn = 0;
    updateTurnUI();
}

function placeInBase(token, slotIdx) {
    token.position = -1;
    const baseSlot = document.getElementById(`base-${token.colorIdx}-${slotIdx}`);
    baseSlot.innerHTML = '';
    baseSlot.appendChild(token.el);
}

function updateTurnUI() {
    // Hide all roll buttons and results
    for(let i=0; i<4; i++) {
        document.getElementById(`roll-btn-${i}`).style.display = 'none';
        document.getElementById(`roll-btn-${i}`).disabled = true;
    }

    // Update active card tracking
    document.querySelectorAll('.player-card').forEach(c => c.classList.remove('active-turn'));
    const currentCard = document.getElementById(`card-${turn}`);
    currentCard.classList.add('active-turn');
    
    // Capitalize color
    const cName = COLORS[turn].charAt(0).toUpperCase() + COLORS[turn].slice(1);
    
    if (players[turn].isAi) {
        turnIndicator.textContent = `${cName} (AI) Turn`;
        turnIndicator.style.color = `var(--${COLORS[turn]})`;
        gameStatus.textContent = "AI is thinking...";
        state = 'waiting_roll';
        setTimeout(performAiTurn, 1000);
    } else {
        turnIndicator.textContent = `${cName}'s Turn`;
        turnIndicator.style.color = `var(--${COLORS[turn]})`;
        gameStatus.textContent = "Rolled your dice!";
        
        let rollBtnPlayer = document.getElementById(`roll-btn-${turn}`);
        rollBtnPlayer.style.display = 'inline-block';
        rollBtnPlayer.disabled = false;
        
        state = 'waiting_roll';
    }
}

// Dice Roll Physics
function attemptRoll() {
    if (state !== 'waiting_roll' || players[turn].isAi) return;
    executeDiceRoll();
}

// Map the new mini active buttons
for(let i=0; i<4; i++) {
    document.getElementById(`roll-btn-${i}`).addEventListener('click', (e) => {
        e.stopPropagation(); // prevent clicking the card underneath and double triggering
        attemptRoll();
    });
}

// Allow rolling by clicking the active player's card or board base
document.querySelectorAll('.player-card').forEach((card, idx) => {
    card.addEventListener('click', () => {
        if (turn === idx) attemptRoll();
    });
});

function executeDiceRoll() {
    state = 'rolling';
    if (!players[turn].isAi) {
        document.getElementById(`roll-btn-${turn}`).disabled = true;
    }
    diceContainer.classList.remove('hidden');
    gameStatus.textContent = "Rolling...";

    // Random roll (increase probability of 6 for testing)
    let rollChance = Math.random();
    if (rollChance > 0.6) {
        diceValue = 6;
    } else {
        diceValue = Math.floor(Math.random() * 5) + 1; // 1 to 5
    }
    
    const xRand = getRandom(4, 8) * 360;
    const yRand = getRandom(4, 8) * 360;
    
    let x = 0, y = 0;
    switch(diceValue) {
        case 1: x = 0; y = 0; break;
        case 6: x = 0; y = 180; break;
        case 2: x = 0; y = -90; break;
        case 5: x = 0; y = 90; break;
        case 3: x = -90; y = 0; break;
        case 4: x = 90; y = 0; break;
    }

    dice.style.transform = `rotateX(${x + xRand}deg) rotateY(${y + yRand}deg)`;

    // Vibrate
    if (window.navigator && window.navigator.vibrate) window.navigator.vibrate(50);

    setTimeout(() => {
        document.getElementById(`res-${turn}`).textContent = diceValue;
        setTimeout(() => {
            diceContainer.classList.add('hidden');
            handleRollResult();
        }, 1000);
    }, 1000);
}

function getRandom(min, max) {
    return Math.floor(Math.random() * (max - min)) + min;
}

function handleRollResult() {
    state = 'waiting_move';
    const movableTokens = players[turn].tokens.filter(t => t.canMove(diceValue));

    if (movableTokens.length === 0) {
        gameStatus.textContent = "No valid moves.";
        setTimeout(nextTurn, 1500);
        return;
    }

    if (players[turn].isAi) {
        // AI Logic: Prioritize moving out of base, capturing, entering home, moving forward
        setTimeout(() => {
            let selectedToken = performAiMoveSelection(movableTokens);
            makeMove(selectedToken);
        }, 1000);
    } else {
        gameStatus.textContent = "Select a token to move.";
        movableTokens.forEach(t => t.el.classList.add('highlight'));
    }
}

function performAiTurn() {
    executeDiceRoll();
}

function performAiMoveSelection(movableTokens) {
    // 1. Move out of base if possible
    let baseTokens = movableTokens.filter(t => t.position === -1);
    if (baseTokens.length > 0) return baseTokens[0];
    
    // 2. See if any move can capture or reach home
    for (let t of movableTokens) {
        let dest = calculateDestination(t, diceValue);
        if (dest.type === 'home') return t;
        if (dest.type === 'normal' && isOccupiedByEnemy(dest.pos, turn) && !STAR_INDEXES.includes(dest.pos)) {
            return t;
        }
    }
    
    // 3. Move token closest to home
    movableTokens.sort((a, b) => b.getRelativePosition() - a.getRelativePosition());
    return movableTokens[0];
}

function calculateDestination(token, steps) {
    if (token.position === -1) {
        return {type: 'normal', pos: START_INDEXES[token.colorIdx]};
    }
    
    const relPos = token.getRelativePosition();
    const newRelPos = relPos + steps;
    
    if (newRelPos === 56) return {type: 'home'};
    if (newRelPos > 50) {
        // Home stretch
        let stretchIdx = newRelPos - 51; // 0 to 4
        return {type: 'stretch', pos: stretchIdx};
    }
    
    // Normal outer circle
    let newPathPos = (token.position + steps) % 52;
    return {type: 'normal', pos: newPathPos};
}

function isOccupiedByEnemy(pos, myColor) {
    for(let i=0; i<4; i++) {
        if (i === myColor) continue;
        for(let t of players[i].tokens) {
            if (t.position === pos) return true;
        }
    }
    return false;
}

async function makeMove(token) {
    state = 'moving';
    // Remove highlights
    players[turn].tokens.forEach(t => t.el.classList.remove('highlight'));
    
    let dest = calculateDestination(token, diceValue);
    
    // Step-by-step animation loop
    if (token.position !== -1 && dest.type !== 'home') {
        // If not jumping directly out of base, and not completing the very last step home
        for (let step = 1; step <= diceValue; step++) {
            let intermediateDest = calculateDestination(token, step);
            if (intermediateDest.type === 'home') break; // will handle at the end
            
            let interCell;
            if (intermediateDest.type === 'normal') {
                let coord = BOARD_PATH[intermediateDest.pos];
                interCell = boardCells[`${coord.r},${coord.c}`];
            } else if (intermediateDest.type === 'stretch') {
                let coord = HOME_PATHS[token.colorIdx][intermediateDest.pos];
                interCell = boardCells[`${coord.r},${coord.c}`];
            }
            
            if (interCell) {
                token.el.remove();
                interCell.appendChild(token.el);
                checkOverlap(interCell);
                
                // wait to show animation
                await new Promise(r => setTimeout(r, 200));
            }
        }
    } else if (token.position === -1) {
        // Move out of base takes 1 smooth step to start position
        await new Promise(r => setTimeout(r, 200));
    }
    
    // Final logic and applying exact final state variables
    if (dest.type === 'home') {
        token.position = 999;
        players[turn].homeCount++;
        document.getElementById(`score-${turn}`).textContent = players[turn].homeCount;
        gameStatus.textContent = "Token reached home!";
        
        // Visually deposit into Home Center!
        const centerEl = document.querySelector('.home-center');
        centerEl.appendChild(token.el);
        token.el.style.position = 'absolute';
        
        // Position them properly inside the center hub without blocking others
        const offset = (players[turn].homeCount - 1) * 12;
        token.el.style.transform = `scale(0.5)`;
        
        if (turn === 0) { // Green (Left Triangle)
            token.el.style.left = `12%`;
            token.el.style.top = `${30 + offset}%`;
            token.el.style.zIndex = `10`;
        } else if (turn === 1) { // Yellow (Top Triangle)
            token.el.style.top = `12%`;
            token.el.style.left = `${30 + offset}%`;
            token.el.style.zIndex = `10`;
        } else if (turn === 2) { // Blue (Right Triangle)
            token.el.style.left = `75%`;
            token.el.style.top = `${30 + offset}%`;
            token.el.style.zIndex = `10`;
        } else if (turn === 3) { // Red (Bottom Triangle)
            token.el.style.top = `75%`;
            token.el.style.left = `${30 + offset}%`;
            token.el.style.zIndex = `10`;
        }
        
        if (players[turn].homeCount === 4) {
            handleVictory();
            return;
        }
        
        setTimeout(handleNextOrBonus, 1000, true);
        return;
    }

    token.el.remove();
    let cellEl;
    if (dest.type === 'normal') {
        token.position = dest.pos;
        let coord = BOARD_PATH[dest.pos];
        cellEl = boardCells[`${coord.r},${coord.c}`];
    } else if (dest.type === 'stretch') {
        token.position = 100 + dest.pos; // 100-104 maps to stretch
        let coord = HOME_PATHS[token.colorIdx][dest.pos];
        cellEl = boardCells[`${coord.r},${coord.c}`];
    }
    
    cellEl.appendChild(token.el);
    checkOverlap(cellEl);

    // Collision detection
    if (dest.type === 'normal' && !STAR_INDEXES.includes(dest.pos)) {
        let captured = false;
        for(let i=0; i<4; i++) {
            if (i === turn) continue;
            players[i].tokens.forEach((enemyToken, idx) => {
                if (enemyToken.position === dest.pos) {
                    // Capture!
                    captured = true;
                    setTimeout(() => {
                        enemyToken.el.remove();
                        placeInBase(enemyToken, idx);
                        gameStatus.textContent = "Captured! Bonus roll!";
                        setTimeout(handleNextOrBonus, 1500, true);
                    }, 500);
                }
            });
        }
        if (!captured) setTimeout(handleNextOrBonus, 500, false);
    } else {
        setTimeout(handleNextOrBonus, 500, false);
    }
}

function checkOverlap(cellEl) {
    const tokens = cellEl.querySelectorAll('.token');
    if (tokens.length > 1) {
        cellEl.classList.add('multiple-tokens');
    } else {
        cellEl.classList.remove('multiple-tokens');
    }
}

function handleNextOrBonus(bonus) {
    if (diceValue === 6 || bonus) {
        // Play again
        state = 'waiting_roll';
        if (players[turn].isAi) {
            gameStatus.textContent = "AI gets another roll!";
            setTimeout(performAiTurn, 1000);
        } else {
            gameStatus.textContent = "Bonus roll!";
            document.getElementById(`roll-btn-${turn}`).disabled = false;
        }
    } else {
        nextTurn();
    }
}

function nextTurn() {
    // Clear last result display
    document.getElementById(`res-${turn}`).textContent = "";
    turn = (turn + 1) % 4;
    updateTurnUI();
}

function handleVictory() {
    gameScreen.classList.remove('active');
    victoryScreen.classList.add('active');
    const cName = COLORS[turn].charAt(0).toUpperCase() + COLORS[turn].slice(1);
    document.getElementById('winner-text').textContent = `${cName} Wins!`;
    document.getElementById('winner-text').style.color = `var(--${COLORS[turn]})`;
}

document.getElementById('restart-game').addEventListener('click', () => {
    victoryScreen.classList.remove('active');
    setupScreen.classList.add('active');
});
