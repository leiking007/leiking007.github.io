(() => {
    'use strict';

    /* ==================== 配置与常量 ==================== */

    const BOARD_RADIUS = 4;
    const CANVAS_SIZE = 720;
    const HEX_RADIUS = 43;
    const HEX_DRAW_RADIUS = 40;
    const HEX_HIT_RADIUS_SQUARED = (HEX_RADIUS * 0.98) ** 2;
    const HEX_DIRECTIONS = [
        [1, 0],
        [1, -1],
        [0, -1],
        [-1, 0],
        [-1, 1],
        [0, 1]
    ];

    const CAT_TWEEN_DURATION_MS = 180;
    const CAT_TURN_DELAY_MS = 220;
    const BLOCK_EFFECT_DURATION_MS = 420;
    const PAW_COLOR_ALPHA = 0.78;

    const CAT_COLORS = {
        fur: '#f59e0b',
        furDark: '#d97706',
        innerEar: '#fecdd3',
        eye: '#3b2a1a',
        nose: '#fb7185',
        blush: 'rgba(251, 113, 133, 0.32)',
        whisker: 'rgba(59, 42, 26, 0.55)'
    };

    // 小猫并非永远最优：部分回合会发呆或随机乱走，保证游戏有可玩性。
    const DIFFICULTIES = {
        easy: { label: '佛系', smartChance: 0.08, daydreamChance: 0.35 },
        normal: { label: '正常', smartChance: 0.18, daydreamChance: 0.25 },
        hard: { label: '机灵', smartChance: 0.32, daydreamChance: 0.12 }
    };
    const DEFAULT_DIFFICULTY = 'normal';

    /* ==================== DOM 引用 ==================== */

    const canvas = document.getElementById('cat-game-canvas');
    if (!canvas) return;

    const context = canvas.getContext('2d');
    if (!context) return;

    const statusElement = document.getElementById('cat-game-status');
    const movesElement = document.getElementById('cat-game-moves');
    const resetButton = document.getElementById('cat-game-reset');
    const overlay = document.getElementById('cat-game-overlay');
    const resultEmoji = document.getElementById('cat-game-result-emoji');
    const resultTitle = document.getElementById('cat-game-result-title');
    const resultText = document.getElementById('cat-game-result-text');
    const playAgainButton = document.getElementById('cat-game-play-again');
    const modeButtons = Array.from(document.querySelectorAll('.cat-game-mode'));

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* ==================== 棋盘数据 ==================== */

    const cellMap = new Map();
    const boardCells = [];

    function createBoard() {
        const spacingX = Math.sqrt(3) * HEX_RADIUS;
        const spacingY = 1.5 * HEX_RADIUS;
        const center = CANVAS_SIZE / 2;

        for (let q = -BOARD_RADIUS; q <= BOARD_RADIUS; q += 1) {
            for (let r = -BOARD_RADIUS; r <= BOARD_RADIUS; r += 1) {
                const ring = Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));
                if (ring > BOARD_RADIUS) continue;

                const cell = {
                    id: `${q},${r}`,
                    q,
                    r,
                    ring,
                    x: center + spacingX * (q + r / 2),
                    y: center + spacingY * r,
                    neighbors: []
                };
                boardCells.push(cell);
                cellMap.set(cell.id, cell);
            }
        }

        boardCells.forEach((cell) => {
            cell.neighbors = HEX_DIRECTIONS.map(([dq, dr]) => cellMap.get(`${cell.q + dq},${cell.r + dr}`)).filter(
                Boolean
            );
        });
    }

    createBoard();
    const centerCell = cellMap.get('0,0');

    /* ==================== 游戏状态 ==================== */

    const state = {
        status: 'playing',
        blocked: new Set(),
        moves: 0,
        cat: centerCell,
        catVisual: { x: centerCell.x, y: centerCell.y },
        busy: false,
        hoveredId: null,
        difficulty: DEFAULT_DIFFICULTY
    };

    let catTween = null;
    let catTurnTimer = null;
    let renderPending = false;
    const blockEffects = new Map();

    /* ==================== 工具函数 ==================== */

    const pickRandom = (items) => items[Math.floor(Math.random() * items.length)];
    const easeOutCubic = (progress) => 1 - (1 - progress) ** 3;

    function setStatus(text) {
        if (statusElement) {
            statusElement.textContent = text;
        }
    }

    function updateMoveCounter() {
        if (movesElement) {
            movesElement.textContent = String(state.moves);
        }
    }

    function getLegalCatMoves() {
        return state.cat.neighbors.filter((cell) => !state.blocked.has(cell.id));
    }

    /**
     * 从所有未封锁的边缘格反向 BFS，得到每个格到最近出口的最短距离。
     * 若小猫所在格不在结果中，说明它已被彻底包围，玩家获胜。
     */
    function computeEscapeDistances() {
        const distances = new Map();
        const queue = [];

        for (const cell of boardCells) {
            if (cell.ring === BOARD_RADIUS && !state.blocked.has(cell.id)) {
                distances.set(cell.id, 0);
                queue.push(cell);
            }
        }

        for (let index = 0; index < queue.length; index += 1) {
            const cell = queue[index];
            const nextDistance = distances.get(cell.id) + 1;
            for (const neighbor of cell.neighbors) {
                if (state.blocked.has(neighbor.id) || distances.has(neighbor.id)) continue;
                distances.set(neighbor.id, nextDistance);
                queue.push(neighbor);
            }
        }

        return distances;
    }

    /* ==================== 绘制 ==================== */

    function readPalette() {
        const styles = getComputedStyle(document.documentElement);
        const read = (name, fallback) => styles.getPropertyValue(name).trim() || fallback;

        return {
            entry: read('--entry', '#ffffff'),
            border: read('--border', '#e2e8f0'),
            accent: read('--accent', '#3b5bdb'),
            accent2: read('--accent-2', '#7048e8'),
            accentSoft: read('--accent-soft', 'rgba(59, 91, 219, 0.1)'),
            accentBorder: read('--accent-border', 'rgba(59, 91, 219, 0.28)'),
            accentContrast: read('--accent-contrast', '#ffffff')
        };
    }

    function setupCanvasResolution() {
        const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = CANVAS_SIZE * pixelRatio;
        canvas.height = CANVAS_SIZE * pixelRatio;
        context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    }

    function traceHexagon(cx, cy, radius) {
        context.beginPath();
        for (let side = 0; side < 6; side += 1) {
            const angle = (Math.PI / 180) * (60 * side - 90);
            const x = cx + radius * Math.cos(angle);
            const y = cy + radius * Math.sin(angle);
            if (side === 0) {
                context.moveTo(x, y);
            } else {
                context.lineTo(x, y);
            }
        }
        context.closePath();
    }

    function drawPawPrint(cx, cy, color) {
        context.save();
        context.fillStyle = color;
        context.globalAlpha = PAW_COLOR_ALPHA;

        context.beginPath();
        context.ellipse(cx, cy + 6, 9.5, 7.5, 0, 0, Math.PI * 2);
        context.fill();

        const toes = [
            [-11.5, -3, 4.2],
            [-4.2, -9, 4.5],
            [4.2, -9, 4.5],
            [11.5, -3, 4.2]
        ];
        for (const [offsetX, offsetY, radius] of toes) {
            context.beginPath();
            context.arc(cx + offsetX, cy + offsetY, radius, 0, Math.PI * 2);
            context.fill();
        }

        context.restore();
    }

    function drawCell(cell, palette) {
        const isBlocked = state.blocked.has(cell.id);
        const isCatCell = state.cat.id === cell.id;
        const isHovered =
            cell.id === state.hoveredId &&
            state.status === 'playing' &&
            !state.busy &&
            !isBlocked &&
            !isCatCell;

        context.save();
        traceHexagon(cell.x, cell.y, HEX_DRAW_RADIUS);

        if (isBlocked) {
            const gradient = context.createLinearGradient(
                cell.x - HEX_DRAW_RADIUS,
                cell.y - HEX_DRAW_RADIUS,
                cell.x + HEX_DRAW_RADIUS,
                cell.y + HEX_DRAW_RADIUS
            );
            gradient.addColorStop(0, palette.accent);
            gradient.addColorStop(1, palette.accent2);
            context.fillStyle = gradient;
            context.fill();

            context.strokeStyle = palette.accentBorder;
            context.lineWidth = 2;
            context.stroke();

            context.globalAlpha = 0.18;
            traceHexagon(cell.x, cell.y, HEX_DRAW_RADIUS - 7);
            context.strokeStyle = palette.accentContrast;
            context.lineWidth = 1.5;
            context.stroke();
            context.globalAlpha = 1;

            drawPawPrint(cell.x, cell.y, palette.accentContrast);
        } else {
            context.fillStyle = isHovered ? palette.accentSoft : palette.entry;
            context.fill();
            context.strokeStyle = isHovered || isCatCell ? palette.accent : palette.border;
            context.lineWidth = isHovered ? 2.5 : isCatCell ? 2 : 1.5;
            context.stroke();
        }

        context.restore();
    }

    function drawBlockEffects(now, palette) {
        for (const [cellId, startedAt] of blockEffects) {
            const cell = cellMap.get(cellId);
            if (!cell) continue;

            const progress = Math.min(1, (now - startedAt) / BLOCK_EFFECT_DURATION_MS);
            const radius = HEX_DRAW_RADIUS + progress * 13;

            context.save();
            context.globalAlpha = (1 - progress) * 0.5;
            traceHexagon(cell.x, cell.y, radius);
            context.strokeStyle = palette.accent;
            context.lineWidth = 3 * (1 - progress) + 1;
            context.stroke();
            context.restore();
        }
    }

    function drawCat(cx, cy, status) {
        const radius = HEX_RADIUS * 0.58;

        context.save();
        context.translate(cx, cy);

        // 地面阴影，让小猫有坐在棋盘上的感觉
        context.beginPath();
        context.ellipse(0, radius * 1.0, radius * 0.95, radius * 0.28, 0, 0, Math.PI * 2);
        context.fillStyle = 'rgba(0, 0, 0, 0.16)';
        context.fill();

        // 耳朵
        context.fillStyle = CAT_COLORS.fur;
        context.strokeStyle = CAT_COLORS.furDark;
        context.lineWidth = 2.2;
        context.lineJoin = 'round';

        context.beginPath();
        context.moveTo(-radius * 0.78, -radius * 0.45);
        context.lineTo(-radius * 0.9, -radius * 1.35);
        context.lineTo(-radius * 0.12, -radius * 0.85);
        context.closePath();
        context.fill();
        context.stroke();

        context.beginPath();
        context.moveTo(radius * 0.78, -radius * 0.45);
        context.lineTo(radius * 0.9, -radius * 1.35);
        context.lineTo(radius * 0.12, -radius * 0.85);
        context.closePath();
        context.fill();
        context.stroke();

        context.fillStyle = CAT_COLORS.innerEar;
        context.beginPath();
        context.moveTo(-radius * 0.64, -radius * 0.58);
        context.lineTo(-radius * 0.76, -radius * 1.08);
        context.lineTo(-radius * 0.32, -radius * 0.82);
        context.closePath();
        context.fill();

        context.beginPath();
        context.moveTo(radius * 0.64, -radius * 0.58);
        context.lineTo(radius * 0.76, -radius * 1.08);
        context.lineTo(radius * 0.32, -radius * 0.82);
        context.closePath();
        context.fill();

        // 猫脸
        context.beginPath();
        context.arc(0, 0, radius, 0, Math.PI * 2);
        context.fillStyle = CAT_COLORS.fur;
        context.fill();
        context.strokeStyle = CAT_COLORS.furDark;
        context.lineWidth = 2.4;
        context.stroke();

        // 腮红
        context.fillStyle = CAT_COLORS.blush;
        context.beginPath();
        context.arc(-radius * 0.55, radius * 0.16, radius * 0.2, 0, Math.PI * 2);
        context.fill();
        context.beginPath();
        context.arc(radius * 0.55, radius * 0.16, radius * 0.2, 0, Math.PI * 2);
        context.fill();

        // 眼睛：游戏进行中圆眼，获胜时 X 眼，逃脱时开心眯眼
        const eyeY = -radius * 0.08;
        const eyeOffsetX = radius * 0.36;

        context.strokeStyle = CAT_COLORS.eye;
        context.fillStyle = CAT_COLORS.eye;
        context.lineWidth = 2.4;
        context.lineCap = 'round';

        if (status === 'won') {
            for (const side of [-1, 1]) {
                const x = eyeOffsetX * side;
                context.beginPath();
                context.moveTo(x - 4, eyeY - 4);
                context.lineTo(x + 4, eyeY + 4);
                context.moveTo(x + 4, eyeY - 4);
                context.lineTo(x - 4, eyeY + 4);
                context.stroke();
            }
        } else if (status === 'lost') {
            for (const side of [-1, 1]) {
                const x = eyeOffsetX * side;
                context.beginPath();
                context.moveTo(x - 4, eyeY + 2);
                context.quadraticCurveTo(x, eyeY - 5, x + 4, eyeY + 2);
                context.stroke();
            }
        } else {
            for (const side of [-1, 1]) {
                const x = eyeOffsetX * side;
                context.beginPath();
                context.arc(x, eyeY, radius * 0.12, 0, Math.PI * 2);
                context.fill();
                context.fillStyle = 'rgba(255, 255, 255, 0.85)';
                context.beginPath();
                context.arc(x - 1.5, eyeY - 1.5, radius * 0.04, 0, Math.PI * 2);
                context.fill();
                context.fillStyle = CAT_COLORS.eye;
            }
        }

        // 鼻子
        context.beginPath();
        context.moveTo(-radius * 0.1, radius * 0.14);
        context.lineTo(radius * 0.1, radius * 0.14);
        context.lineTo(0, radius * 0.27);
        context.closePath();
        context.fillStyle = CAT_COLORS.nose;
        context.fill();

        // 嘴巴
        context.strokeStyle = CAT_COLORS.eye;
        context.lineWidth = 1.8;
        context.beginPath();
        context.moveTo(0, radius * 0.27);
        context.lineTo(0, radius * 0.38);
        context.moveTo(0, radius * 0.38);
        context.quadraticCurveTo(-radius * 0.14, radius * 0.52, -radius * 0.25, radius * 0.37);
        context.moveTo(0, radius * 0.38);
        context.quadraticCurveTo(radius * 0.14, radius * 0.52, radius * 0.25, radius * 0.37);
        context.stroke();

        // 胡须
        context.strokeStyle = CAT_COLORS.whisker;
        context.lineWidth = 1.5;
        for (const side of [-1, 1]) {
            context.beginPath();
            context.moveTo(side * radius * 0.42, radius * 0.12);
            context.lineTo(side * radius * 1.02, radius * 0.04);
            context.moveTo(side * radius * 0.42, radius * 0.24);
            context.lineTo(side * radius * 1.02, radius * 0.31);
            context.stroke();
        }

        context.restore();
    }

    function renderFrame(now) {
        renderPending = false;

        if (catTween) {
            const progress = Math.min(1, (now - catTween.startedAt) / catTween.duration);
            const eased = easeOutCubic(progress);
            state.catVisual = {
                x: catTween.from.x + (catTween.to.x - catTween.from.x) * eased,
                y: catTween.from.y + (catTween.to.y - catTween.from.y) * eased
            };

            if (progress >= 1) {
                const completed = catTween.onComplete;
                state.catVisual = { ...catTween.to };
                catTween = null;
                completed?.();
            }
        }

        for (const [cellId, startedAt] of blockEffects) {
            if (now - startedAt >= BLOCK_EFFECT_DURATION_MS) {
                blockEffects.delete(cellId);
            }
        }

        const palette = readPalette();
        context.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

        for (const cell of boardCells) {
            drawCell(cell, palette);
        }
        drawBlockEffects(now, palette);
        drawCat(state.catVisual.x, state.catVisual.y, state.status);

        if (catTween || blockEffects.size > 0) {
            requestRender();
        }
    }

    function requestRender() {
        if (renderPending) return;
        renderPending = true;
        requestAnimationFrame(renderFrame);
    }

    /* ==================== 游戏流程 ==================== */

    const center = { x: centerCell.x, y: centerCell.y };

    function hideResult() {
        if (overlay) {
            overlay.hidden = true;
        }
    }

    function finishGame(playerWon) {
        state.status = playerWon ? 'won' : 'lost';
        state.busy = false;
        state.hoveredId = null;
        canvas.style.cursor = 'default';

        if (playerWon) {
            setStatus('小猫被围住啦，胜利！');
        } else {
            setStatus('小猫一溜烟跑出了棋盘……');
        }

        if (overlay) {
            overlay.hidden = false;
        }
        if (resultEmoji) {
            resultEmoji.textContent = playerWon ? '🎉' : '😹';
        }
        if (resultTitle) {
            resultTitle.textContent = playerWon ? '围住啦！' : '小猫溜走了！';
        }
        if (resultText) {
            resultText.textContent = playerWon
                ? `你用 ${state.moves} 步把小猫封印在棋盘中央，404 的烦恼也一起被围住了。`
                : '它顺着最短路跑到了棋盘边缘。再试一次，提前在它的必经之路上按下爪印吧！';
        }
        requestRender();
    }

    function startCatTween(targetCell, onComplete) {
        const to = { x: targetCell.x, y: targetCell.y };

        if (prefersReducedMotion) {
            state.catVisual = to;
            onComplete();
            requestRender();
            return;
        }

        catTween = {
            from: { ...state.catVisual },
            to,
            startedAt: performance.now(),
            duration: CAT_TWEEN_DURATION_MS,
            onComplete
        };
        requestRender();
    }

    function moveCat(targetCell) {
        state.cat = targetCell;
        startCatTween(targetCell, () => {
            if (targetCell.ring === BOARD_RADIUS) {
                finishGame(false);
                return;
            }

            state.busy = false;
            setStatus('轮到你了：继续封住小猫的去路');
            requestRender();
        });
    }

    function performCatTurn() {
        if (state.status !== 'playing') return;

        const difficulty = DIFFICULTIES[state.difficulty];
        const legalMoves = getLegalCatMoves();
        if (!legalMoves.length) {
            finishGame(true);
            return;
        }

        if (Math.random() < difficulty.daydreamChance) {
            state.busy = false;
            setStatus('小猫突然走神了，趁现在封住它！');
            requestRender();
            return;
        }

        const escapeMove = legalMoves.find((cell) => cell.ring === BOARD_RADIUS);
        if (escapeMove) {
            moveCat(escapeMove);
            return;
        }

        const distances = computeEscapeDistances();
        if (!distances.has(state.cat.id)) {
            finishGame(true);
            return;
        }

        let targetCell;
        if (Math.random() < difficulty.smartChance) {
            const scoredMoves = legalMoves.map((cell) => ({
                cell,
                distance: distances.get(cell.id) ?? Infinity
            }));
            const shortestDistance = Math.min(...scoredMoves.map((item) => item.distance));
            const bestMoves = scoredMoves
                .filter((item) => item.distance === shortestDistance)
                .map((item) => item.cell);
            targetCell = pickRandom(bestMoves);
        } else {
            targetCell = pickRandom(legalMoves);
        }

        moveCat(targetCell);
    }

    function scheduleCatTurn() {
        clearTimeout(catTurnTimer);
        catTurnTimer = window.setTimeout(performCatTurn, CAT_TURN_DELAY_MS);
    }

    function placeBlock(cell) {
        state.blocked.add(cell.id);
        state.moves += 1;
        updateMoveCounter();
        blockEffects.set(cell.id, performance.now());
        state.hoveredId = null;
        canvas.style.cursor = 'default';

        const distances = computeEscapeDistances();
        const isSurrounded = !distances.has(state.cat.id) || getLegalCatMoves().length === 0;
        if (isSurrounded) {
            requestRender();
            finishGame(true);
            return;
        }

        state.busy = true;
        setStatus('小猫正在观察逃跑路线…');
        requestRender();
        scheduleCatTurn();
    }

    function handleBoardClick(event) {
        if (state.status !== 'playing' || state.busy) return;

        const cell = getCellFromPointer(event);
        if (!cell) return;

        if (cell.id === state.cat.id) {
            setStatus('喵？小猫脚下的格子可封不住～');
            return;
        }
        if (state.blocked.has(cell.id)) return;

        placeBlock(cell);
    }

    function getCellFromPointer(event) {
        const rect = canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return null;

        const x = ((event.clientX - rect.left) * CANVAS_SIZE) / rect.width;
        const y = ((event.clientY - rect.top) * CANVAS_SIZE) / rect.height;

        let closestCell = null;
        let closestDistanceSquared = Infinity;

        for (const cell of boardCells) {
            const dx = cell.x - x;
            const dy = cell.y - y;
            const distanceSquared = dx * dx + dy * dy;
            if (distanceSquared < closestDistanceSquared) {
                closestDistanceSquared = distanceSquared;
                closestCell = cell;
            }
        }

        return closestDistanceSquared <= HEX_HIT_RADIUS_SQUARED ? closestCell : null;
    }

    function handlePointerMove(event) {
        if (event.pointerType === 'touch' || state.status !== 'playing' || state.busy) return;

        const cell = getCellFromPointer(event);
        const hoveredId =
            cell && !state.blocked.has(cell.id) && cell.id !== state.cat.id ? cell.id : null;

        if (hoveredId === state.hoveredId) return;

        state.hoveredId = hoveredId;
        canvas.style.cursor = hoveredId ? 'pointer' : 'default';
        requestRender();
    }

    function handlePointerLeave() {
        if (state.hoveredId === null) return;
        state.hoveredId = null;
        canvas.style.cursor = 'default';
        requestRender();
    }

    function resetGame() {
        clearTimeout(catTurnTimer);
        catTween = null;
        blockEffects.clear();

        state.status = 'playing';
        state.blocked.clear();
        state.moves = 0;
        state.cat = centerCell;
        state.catVisual = { ...center };
        state.busy = false;
        state.hoveredId = null;
        canvas.style.cursor = 'default';

        updateMoveCounter();
        hideResult();
        setStatus('轮到你了：点击格子封住小猫的去路');
        requestRender();
    }

    function initDifficultyControls() {
        modeButtons.forEach((button) => {
            button.addEventListener('click', () => {
                const mode = button.dataset.mode;
                if (!DIFFICULTIES[mode]) return;

                state.difficulty = mode;
                modeButtons.forEach((item) => {
                    const isActive = item === button;
                    item.classList.toggle('is-active', isActive);
                    item.setAttribute('aria-pressed', String(isActive));
                });

                if (state.status === 'playing' && !state.busy) {
                    setStatus(`小猫已切换为「${DIFFICULTIES[mode].label}」模式，请继续围堵`);
                } else if (state.status !== 'playing') {
                    setStatus(`下一局小猫将以「${DIFFICULTIES[mode].label}」模式出场`);
                }
            });
        });
    }

    /* ==================== 启动 ==================== */

    setupCanvasResolution();
    canvas.addEventListener('click', handleBoardClick);
    canvas.addEventListener('pointermove', handlePointerMove);
    canvas.addEventListener('pointerleave', handlePointerLeave);
    resetButton?.addEventListener('click', resetGame);
    playAgainButton?.addEventListener('click', resetGame);
    initDifficultyControls();

    new MutationObserver(requestRender).observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['data-theme']
    });

    resetGame();
})();
