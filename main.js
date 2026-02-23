class SoundEngine {
    constructor() {
        this.ctx = null;
        this.isMuted = false;
        this.masterGain = null;
    }

    init() {
        if (!this.ctx) {
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            this.ctx = new AudioContext();
            this.masterGain = this.ctx.createGain();
            this.masterGain.connect(this.ctx.destination);
            this.masterGain.gain.value = 0.5;
        }
        if (this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    setMute(shouldMute) {
        this.isMuted = shouldMute;
        if (this.masterGain) {
            const now = this.ctx.currentTime;
            this.masterGain.gain.cancelScheduledValues(now);
            this.masterGain.gain.linearRampToValueAtTime(shouldMute ? 0 : 0.5, now + 0.1);
        }
    }

    play(freq, type = 'sine', duration = 0.3) {
        if (this.isMuted || !this.ctx) return;
        
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        
        osc.type = type;
        osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
        
        gain.gain.setValueAtTime(0, this.ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.3, this.ctx.currentTime + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
        
        osc.connect(gain);
        gain.connect(this.masterGain);
        
        osc.start();
        osc.stop(this.ctx.currentTime + duration);
    }

    playFlip() { this.play(300, 'triangle', 0.1); }
    playMatch() { 
        this.play(440, 'sine', 0.2); 
        setTimeout(() => this.play(554, 'sine', 0.4), 150);
    }
}

class MemoryGame {
    constructor(container, sound) {
        this.container = container;
        this.sound = sound;
        this.icons = ['spa', 'pets', 'wb_sunny', 'local_florist', 'star', 'music_note', 'favorite', 'home'];
        this.cards = [];
        this.flipped = [];
        this.lockBoard = false;
        this.matches = 0;
    }

    start() {
        this.container.innerHTML = '';
        this.matches = 0;
        this.flipped = [];
        this.lockBoard = false;
        document.getElementById('score-val').innerText = '0';
        document.getElementById('score-display').classList.remove('hidden');

        const grid = document.createElement('div');
        grid.className = 'memory-grid';
        
        const deck = [...this.icons, ...this.icons].sort(() => 0.5 - Math.random());

        deck.forEach((icon, i) => {
            const card = document.createElement('button');
            card.className = 'memory-card';
            card.dataset.state = 'closed';
            card.dataset.icon = icon;
            card.setAttribute('aria-label', `Carta ${i+1}`);
            
            const iconEl = document.createElement('span');
            iconEl.className = 'material-symbols-rounded';
            iconEl.innerText = icon;
            
            card.appendChild(iconEl);
            card.onclick = () => this.flip(card);
            
            grid.appendChild(card);
        });

        this.container.appendChild(grid);
    }

    flip(card) {
        if (this.lockBoard) return;
        if (card.dataset.state !== 'closed') return;
        if (this.flipped.includes(card)) return;

        this.sound.init(); 
        this.sound.playFlip();
        
        card.dataset.state = 'open';
        this.flipped.push(card);

        if (this.flipped.length === 2) {
            this.checkMatch();
        }
    }

    checkMatch() {
        this.lockBoard = true;
        const [c1, c2] = this.flipped;
        const isMatch = c1.dataset.icon === c2.dataset.icon;

        if (isMatch) {
            this.sound.playMatch();
            c1.dataset.state = 'matched';
            c2.dataset.state = 'matched';
            this.matches++;
            document.getElementById('score-val').innerText = this.matches;
            this.flipped = [];
            this.lockBoard = false;
        } else {
            setTimeout(() => {
                c1.dataset.state = 'closed';
                c2.dataset.state = 'closed';
                this.flipped = [];
                this.lockBoard = false;
            }, 1000);
        }
    }

    stop() {
        this.container.innerHTML = '';
        document.getElementById('score-display').classList.add('hidden');
    }
}

// --- JOGO DE RESPIRAÇÃO ---
class BreathGame {
    constructor(container, sound) {
        this.container = container;
        this.sound = sound;
        this.timer = null;
        this.active = false;
    }

    start() {
        this.active = true;
        this.container.innerHTML = `
            <div class="breath-container">
                <div id="breath-circle" class="breath-circle">Inspire</div>
                <p id="breath-label" class="breath-label">Prepare-se...</p>
            </div>
        `;
        this.runPhase('inhale');
    }

    runPhase(phase) {
        if (!this.active) return;
        const circle = document.getElementById('breath-circle');
        const label = document.getElementById('breath-label');
        if (!circle) return;

        if (phase === 'inhale') {
            circle.style.transition = 'transform 4s ease-in-out, background 4s';
            circle.style.transform = 'scale(1.5)';
            circle.style.backgroundColor = '#48a5f1';
            circle.innerText = 'Inspire';
            label.innerText = 'Encha os pulmões (4s)';
            this.timer = setTimeout(() => this.runPhase('hold'), 4000);
        } 
        else if (phase === 'hold') {
            circle.style.transition = 'none';
            circle.innerText = 'Segure';
            label.innerText = 'Mantenha o ar (7s)';
            this.timer = setTimeout(() => this.runPhase('exhale'), 7000);
        } 
        else if (phase === 'exhale') {
            circle.style.transition = 'transform 8s ease-in-out, background 8s';
            circle.style.transform = 'scale(1)';
            circle.style.backgroundColor = '#E8F0FE';
            circle.innerText = 'Expire';
            label.innerText = 'Solte devagar (8s)';
            this.timer = setTimeout(() => this.runPhase('inhale'), 8000);
        }
    }

    stop() {
        this.active = false;
        if (this.timer) clearTimeout(this.timer);
        this.container.innerHTML = '';
    }
}

// --- CONTROLLER PRINCIPAL ---
class AppController {
    constructor() {
        this.sound = new SoundEngine();
        this.activeGame = null;
        this.elements = {
            viewLib: document.getElementById('view-library'),
            viewGame: document.getElementById('view-game'),
            stage: document.getElementById('game-stage'),
            title: document.getElementById('game-title'),
            panicBtn: document.getElementById('btn-panic'),
            panicText: document.getElementById('panic-text'),
            navItems: document.querySelectorAll('.nav-item')
        };
        this.initEvents();
    }

    initEvents() {
        this.elements.panicBtn.onclick = () => this.togglePanic();
        document.getElementById('btn-mixer').onclick = () => document.getElementById('modal-settings').showModal();
        document.getElementById('pref-mute').onchange = (e) => this.sound.setMute(e.target.checked);
        document.getElementById('pref-motion').onchange = (e) => document.body.setAttribute('data-motion', e.target.checked ? 'reduced' : 'allow');
    }

    launch(gameType) {
        this.sound.init();
        this.elements.viewLib.classList.add('hidden');
        this.elements.viewGame.classList.remove('hidden');
        this.elements.navItems.forEach(n => n.classList.remove('active'));

        if (gameType === 'memory') {
            this.elements.title.innerText = "Memory Zen";
            this.activeGame = new MemoryGame(this.elements.stage, this.sound);
        } else if (gameType === 'breath') {
            this.elements.title.innerText = "Respiração Guiada";
            this.activeGame = new BreathGame(this.elements.stage, this.sound);
        }

        this.activeGame.start();
    }

    showLibrary() {
        if (this.activeGame) this.activeGame.stop();
        this.activeGame = null;
        this.elements.viewGame.classList.add('hidden');
        this.elements.viewLib.classList.remove('hidden');
        document.getElementById('nav-library').classList.add('active');
    }

    restartGame() {
        if (this.activeGame) {
            this.activeGame.stop();
            this.activeGame.start();
        }
    }

    togglePanic() {
        const isPanic = this.elements.panicBtn.getAttribute('aria-pressed') === 'true';
        if (!isPanic) {
            document.body.setAttribute('data-theme', 'calm');
            this.elements.panicBtn.setAttribute('aria-pressed', 'true');
            this.elements.panicText.innerText = "Restaurar";
            this.sound.setMute(true);
            document.getElementById('pref-mute').checked = true;
            
            if (this.activeGame) {
                this.activeGame.stop();
                this.elements.stage.innerHTML = `<div style="text-align:center; padding: 20px; color: var(--color-text-secondary)"><span class="material-symbols-rounded" style="font-size:48px">pause_circle</span><p>Atividade pausada.</p></div>`;
            }
        } else {
            document.body.setAttribute('data-theme', 'default');
            this.elements.panicBtn.setAttribute('aria-pressed', 'false');
            this.elements.panicText.innerText = "Modo Calma";
        }
    }
}

const App = new AppController();