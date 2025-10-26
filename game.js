class PyjamaPatrol {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');

        // Make canvas fullscreen
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;

        // Game state
        this.gameState = 'playing'; // 'playing', 'win', 'lose', 'losing_animation', 'winning_animation', 'settings'
        this.pyjamaCollected = 0;
        this.pyjamaNeeded = 5;

        // Settings
        this.settings = {
            extremeMode: false
        };

        // Animation state for losing sequence
        this.losingAnimation = {
            phase: 0, // 0: freeze, 1: spin, 2: grow and fly
            timer: 0,
            rotation: 0,
            scale: 1,
            originalX: 0,
            originalY: 0
        };

        // Animation state for winning sequence
        this.winningAnimation = {
            phase: 0, // 0: freeze, 1: celebrate (jump left/right)
            timer: 0,
            jumpOffset: 0,
            jumpDirection: 1,
            originalX: 0,
            originalY: 0
        };

        // Calculate sizes based on screen
        const girlSize = Math.min(this.canvas.width, this.canvas.height) / 10;
        const monsterSize = girlSize; // Same size as girl

        // Game objects
        this.girl = {
            x: this.canvas.width / 2 - girlSize / 2,
            y: this.canvas.height / 2 - girlSize / 2,
            width: girlSize,
            height: girlSize,
            speed: 4.2,
            facingRight: true
        };

        this.monsters = [
            { x: 100, y: 100, width: monsterSize, height: monsterSize, baseSpeed: 0.2, speed: 0.2, type: 1 },
            { x: this.canvas.width - monsterSize - 100, y: 100, width: monsterSize, height: monsterSize, baseSpeed: 0.25, speed: 0.25, type: 2 },
            { x: 100, y: this.canvas.height - monsterSize - 100, width: monsterSize, height: monsterSize, baseSpeed: 0.3, speed: 0.3, type: 3 }
        ];

        this.currentPyjama = null;
        this.pyjamaTypes = ['pyjama_shirt.png', 'pyjama_trousers.png'];

        // Input handling
        this.keys = {};

        // Images
        this.images = {};
        this.imagesLoaded = 0;
        this.totalImages = 9;

        this.loadImages();
        this.setupEventListeners();
        this.setupResizeHandler();
    }

    loadImages() {
        const imageFiles = [
            'girl.png',
            'monster_1.png',
            'monster_2.png',
            'monster_3.png',
            'pyjama_shirt.png',
            'pyjama_trousers.png',
            'room_background.png',
            'win.png',
            'lost.png'
        ];

        imageFiles.forEach(filename => {
            const img = new Image();
            img.onload = () => {
                this.imagesLoaded++;
                if (this.imagesLoaded === this.totalImages) {
                    this.spawnPyjama();
                    this.gameLoop();
                }
            };
            img.src = `assets/${filename}`;
            this.images[filename] = img;
        });
    }

    setupEventListeners() {
        document.addEventListener('keydown', (e) => {
            this.keys[e.key] = true;
            // ESC key to close settings
            if (e.key === 'Escape' && this.gameState === 'settings') {
                this.gameState = 'playing';
            }
        });

        document.addEventListener('keyup', (e) => {
            this.keys[e.key] = false;
        });

        // Click event for settings gear and settings menu
        this.canvas.addEventListener('click', (e) => {
            this.handleClick(e);
        });
    }

    setupResizeHandler() {
        window.addEventListener('resize', () => {
            this.canvas.width = window.innerWidth;
            this.canvas.height = window.innerHeight;
        });
    }

    spawnPyjama() {
        const randomType = this.pyjamaTypes[Math.floor(Math.random() * this.pyjamaTypes.length)];
        const pyjamaSize = this.girl.width * 0.6; // Smaller than girl for easier collection
        this.currentPyjama = {
            x: Math.random() * (this.canvas.width - pyjamaSize) + pyjamaSize / 2,
            y: Math.random() * (this.canvas.height - pyjamaSize) + pyjamaSize / 2,
            width: pyjamaSize,
            height: pyjamaSize,
            type: randomType,
            pulseTimer: 0,
            baseSize: pyjamaSize
        };
    }

    update() {
        if (this.gameState === 'losing_animation') {
            this.updateLosingAnimation();
            return;
        }
        if (this.gameState === 'winning_animation') {
            this.updateWinningAnimation();
            return;
        }
        if (this.gameState !== 'playing') return;

        // Update girl position
        if (this.keys['ArrowLeft'] && this.girl.x > 0) {
            this.girl.x -= this.girl.speed;
            this.girl.facingRight = false;
        }
        if (this.keys['ArrowRight'] && this.girl.x < this.canvas.width - this.girl.width) {
            this.girl.x += this.girl.speed;
            this.girl.facingRight = true;
        }
        if (this.keys['ArrowUp'] && this.girl.y > 0) {
            this.girl.y -= this.girl.speed;
        }
        if (this.keys['ArrowDown'] && this.girl.y < this.canvas.height - this.girl.height) {
            this.girl.y += this.girl.speed;
        }

        // Update monsters (simple chase AI)
        this.monsters.forEach(monster => {
            const dx = this.girl.x - monster.x;
            const dy = this.girl.y - monster.y;
            const distance = Math.sqrt(dx * dx + dy * dy);

            if (distance > 0) {
                monster.x += (dx / distance) * monster.speed;
                monster.y += (dy / distance) * monster.speed;
            }
        });

        // Update pyjama pulsing animation
        if (this.currentPyjama) {
            this.currentPyjama.pulseTimer += 0.02;
            const pulseScale = 1 + Math.sin(this.currentPyjama.pulseTimer) * 0.2;
            this.currentPyjama.width = this.currentPyjama.baseSize * pulseScale;
            this.currentPyjama.height = this.currentPyjama.baseSize * pulseScale;
        }

        // Check collisions
        this.checkCollisions();
    }

    checkCollisions() {
        // Check pyjama collection
        if (this.currentPyjama && this.isColliding(this.girl, this.currentPyjama)) {
            this.pyjamaCollected++;
            this.currentPyjama = null;

            if (this.pyjamaCollected >= this.pyjamaNeeded) {
                this.startWinningAnimation();
            } else {
                // Spawn new pyjama after a short delay
                setTimeout(() => {
                    if (this.gameState === 'playing') {
                        this.spawnPyjama();
                    }
                }, 1000);
            }
        }

        // Check monster collisions
        this.monsters.forEach(monster => {
            if (this.isColliding(this.girl, monster)) {
                this.startLosingAnimation();
            }
        });
    }

    isColliding(obj1, obj2) {
        return obj1.x < obj2.x + obj2.width &&
            obj1.x + obj1.width > obj2.x &&
            obj1.y < obj2.y + obj2.height &&
            obj1.y + obj1.height > obj2.y;
    }

    startLosingAnimation() {
        this.gameState = 'losing_animation';
        this.losingAnimation.phase = 0;
        this.losingAnimation.timer = 0;
        this.losingAnimation.rotation = 0;
        this.losingAnimation.scale = 1;
        this.losingAnimation.originalX = this.girl.x;
        this.losingAnimation.originalY = this.girl.y;
    }

    updateLosingAnimation() {
        this.losingAnimation.timer++;

        if (this.losingAnimation.phase === 0) {
            // Phase 0: Freeze for 30 frames (0.5 seconds at 60fps)
            if (this.losingAnimation.timer >= 30) {
                this.losingAnimation.phase = 1;
                this.losingAnimation.timer = 0;
            }
        } else if (this.losingAnimation.phase === 1) {
            // Phase 1: Spin for 120 frames (2 seconds)
            this.losingAnimation.rotation += 0.2;
            if (this.losingAnimation.timer >= 120) {
                this.losingAnimation.phase = 2;
                this.losingAnimation.timer = 0;
            }
        } else if (this.losingAnimation.phase === 2) {
            // Phase 2: Grow and fly out for 90 frames (1.5 seconds)
            this.losingAnimation.scale += 0.05;
            this.girl.y -= 3; // Move up
            if (this.losingAnimation.timer >= 90) {
                this.gameState = 'lose';
            }
        }
    }

    startWinningAnimation() {
        this.gameState = 'winning_animation';
        this.winningAnimation.phase = 0;
        this.winningAnimation.timer = 0;
        this.winningAnimation.jumpOffset = 0;
        this.winningAnimation.jumpDirection = 1;
        this.winningAnimation.originalX = this.girl.x;
        this.winningAnimation.originalY = this.girl.y;
    }

    updateWinningAnimation() {
        this.winningAnimation.timer++;

        if (this.winningAnimation.phase === 0) {
            // Phase 0: Freeze for 30 frames (0.5 seconds at 60fps)
            if (this.winningAnimation.timer >= 30) {
                this.winningAnimation.phase = 1;
                this.winningAnimation.timer = 0;
            }
        } else if (this.winningAnimation.phase === 1) {
            // Phase 1: Celebrate by jumping left and right for 180 frames (3 seconds)
            const jumpSpeed = 3;
            const jumpHeight = 20;

            // Horizontal jumping motion
            this.winningAnimation.jumpOffset += this.winningAnimation.jumpDirection * jumpSpeed;
            if (Math.abs(this.winningAnimation.jumpOffset) > 40) {
                this.winningAnimation.jumpDirection *= -1;
                this.girl.facingRight = this.winningAnimation.jumpDirection > 0;
            }

            // Vertical bouncing motion
            const bouncePhase = (this.winningAnimation.timer * 0.3) % (Math.PI * 2);
            const verticalOffset = Math.abs(Math.sin(bouncePhase)) * jumpHeight;

            this.girl.x = this.winningAnimation.originalX + this.winningAnimation.jumpOffset;
            this.girl.y = this.winningAnimation.originalY - verticalOffset;

            if (this.winningAnimation.timer >= 180) {
                this.gameState = 'win';
            }
        }
    }

    render() {
        // Clear canvas
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        // Draw background
        this.ctx.drawImage(this.images['room_background.png'], 0, 0, this.canvas.width, this.canvas.height);

        // Add dimming overlay to make characters more visible
        this.ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        if (this.gameState === 'playing' || this.gameState === 'losing_animation' || this.gameState === 'winning_animation') {
            // Draw monsters
            this.monsters.forEach(monster => {
                const monsterImage = this.images[`monster_${monster.type}.png`];
                this.ctx.drawImage(monsterImage, monster.x, monster.y, monster.width, monster.height);
            });

            // Draw current pyjama piece
            if (this.currentPyjama && this.gameState === 'playing') {
                this.drawPyjama();
            }

            // Draw girl (with animation if losing)
            this.drawGirl();

            // Draw UI only during playing
            if (this.gameState === 'playing') {
                this.drawUI();
            }
        } else if (this.gameState === 'win') {
            this.ctx.drawImage(this.images['win.png'], 0, 0, this.canvas.width, this.canvas.height);
        } else if (this.gameState === 'lose') {
            this.ctx.drawImage(this.images['lost.png'], 0, 0, this.canvas.width, this.canvas.height);
        } else if (this.gameState === 'settings') {
            this.drawSettings();
        }
    }

    drawGirl() {
        // Save the current context for transformations
        this.ctx.save();

        if (this.gameState === 'losing_animation') {
            // Calculate center point for rotation
            const centerX = this.losingAnimation.originalX + this.girl.width / 2;
            const centerY = this.girl.y + this.girl.height / 2;

            // Move to center, rotate, scale, then move back
            this.ctx.translate(centerX, centerY);
            this.ctx.rotate(this.losingAnimation.rotation);
            this.ctx.scale(this.losingAnimation.scale, this.losingAnimation.scale);
            this.ctx.translate(-this.girl.width / 2, -this.girl.height / 2);

            // Draw the girl
            this.ctx.drawImage(this.images['girl.png'], 0, 0, this.girl.width, this.girl.height);
        } else {
            // Handle facing direction for normal and winning animation
            const centerX = this.girl.x + this.girl.width / 2;
            const centerY = this.girl.y + this.girl.height / 2;

            // Move to center
            this.ctx.translate(centerX, centerY);

            // Flip horizontally if facing left
            if (!this.girl.facingRight) {
                this.ctx.scale(-1, 1);
            }

            // Move back and draw
            this.ctx.translate(-this.girl.width / 2, -this.girl.height / 2);
            this.ctx.drawImage(this.images['girl.png'], 0, 0, this.girl.width, this.girl.height);
        }

        // Restore the context
        this.ctx.restore();
    }

    drawPyjama() {
        // Calculate the center position to keep pyjama centered while pulsing
        const centerX = this.currentPyjama.x + this.currentPyjama.baseSize / 2;
        const centerY = this.currentPyjama.y + this.currentPyjama.baseSize / 2;
        const drawX = centerX - this.currentPyjama.width / 2;
        const drawY = centerY - this.currentPyjama.height / 2;

        this.ctx.drawImage(this.images[this.currentPyjama.type],
            drawX, drawY,
            this.currentPyjama.width, this.currentPyjama.height);
    }

    drawUI() {
        // Scale UI based on screen size
        const fontSize = Math.min(this.canvas.width, this.canvas.height) / 20;
        const padding = fontSize / 2;

        // Draw pyjama counter with playful styling (matching girl's outfit)
        this.ctx.fillStyle = '#FF9999';
        this.ctx.strokeStyle = '#87CEEB';
        this.ctx.lineWidth = 3;
        this.ctx.font = `bold ${fontSize}px Comic Sans MS, cursive, sans-serif`;
        this.ctx.textAlign = 'left';

        const counterText = `${this.pyjamaCollected}/${this.pyjamaNeeded} 👕`;

        // Draw text with outline for better visibility
        this.ctx.strokeText(counterText, padding, padding + fontSize);
        this.ctx.fillText(counterText, padding, padding + fontSize);

        // Draw settings gear icon
        this.drawSettingsGear();
    }

    drawSettingsGear() {
        const gearSize = Math.min(this.canvas.width, this.canvas.height) / 20;
        const gearX = this.canvas.width - gearSize - 20;
        const gearY = 20;

        // Draw gear background
        this.ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        this.ctx.fillRect(gearX - 5, gearY - 5, gearSize + 10, gearSize + 10);

        // Draw simple gear icon (using text for simplicity)
        this.ctx.fillStyle = 'white';
        this.ctx.font = `${gearSize}px Arial`;
        this.ctx.textAlign = 'center';
        this.ctx.fillText('⚙', gearX + gearSize / 2, gearY + gearSize * 0.8);
        this.ctx.textAlign = 'left'; // Reset alignment

        // Store gear position for click detection
        this.gearButton = { x: gearX - 5, y: gearY - 5, width: gearSize + 10, height: gearSize + 10 };
    }

    handleClick(e) {
        const rect = this.canvas.getBoundingClientRect();
        const clickX = e.clientX - rect.left;
        const clickY = e.clientY - rect.top;

        if (this.gameState === 'playing') {
            // Check if gear icon was clicked
            if (this.gearButton &&
                clickX >= this.gearButton.x && clickX <= this.gearButton.x + this.gearButton.width &&
                clickY >= this.gearButton.y && clickY <= this.gearButton.y + this.gearButton.height) {
                this.gameState = 'settings';
            }
        } else if (this.gameState === 'settings') {
            this.handleSettingsClick(clickX, clickY);
        }
    }

    handleSettingsClick(clickX, clickY) {
        const centerX = this.canvas.width / 2;
        const centerY = this.canvas.height / 2;
        const buttonWidth = 300;
        const buttonHeight = 60;

        // Check extreme mode toggle
        const extremeModeY = centerY - 50;
        if (clickX >= centerX - buttonWidth / 2 && clickX <= centerX + buttonWidth / 2 &&
            clickY >= extremeModeY && clickY <= extremeModeY + buttonHeight) {
            this.settings.extremeMode = !this.settings.extremeMode;
            this.updateMonsterSpeeds();
        }

        // Check back button
        const backButtonY = centerY + 100;
        if (clickX >= centerX - buttonWidth / 2 && clickX <= centerX + buttonWidth / 2 &&
            clickY >= backButtonY && clickY <= backButtonY + buttonHeight) {
            this.gameState = 'playing';
        }
    }

    updateMonsterSpeeds() {
        const multiplier = this.settings.extremeMode ? 6 : 1;
        this.monsters.forEach(monster => {
            monster.speed = monster.baseSpeed * multiplier;
        });
    }

    drawSettings() {
        // Soft pastel overlay
        this.ctx.fillStyle = 'rgba(255, 240, 245, 0.95)';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        const centerX = this.canvas.width / 2;
        const centerY = this.canvas.height / 2;
        const fontSize = Math.min(this.canvas.width, this.canvas.height) / 18;

        // Draw main settings panel with rounded corners effect
        this.ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
        this.ctx.fillRect(centerX - 200, centerY - 180, 400, 360);

        // Add a subtle border
        this.ctx.strokeStyle = '#FFB3D9';
        this.ctx.lineWidth = 4;
        this.ctx.strokeRect(centerX - 200, centerY - 180, 400, 360);

        // Settings title with playful font
        this.ctx.fillStyle = '#FF9999';
        this.ctx.strokeStyle = '#87CEEB';
        this.ctx.lineWidth = 2;
        this.ctx.font = `bold ${fontSize * 1.8}px Comic Sans MS, cursive, sans-serif`;
        this.ctx.textAlign = 'center';
        this.ctx.strokeText('⚙️ Settings ⚙️', centerX, centerY - 120);
        this.ctx.fillText('⚙️ Settings ⚙️', centerX, centerY - 120);

        // Extreme mode toggle with cute styling
        const buttonWidth = 280;
        const buttonHeight = 50;
        const buttonX = centerX - buttonWidth / 2;
        const buttonY = centerY - 50;

        // Toggle button background
        this.ctx.fillStyle = this.settings.extremeMode ? '#FFB3BA' : '#E8F4FD';
        this.ctx.fillRect(buttonX, buttonY, buttonWidth, buttonHeight);

        // Toggle button border
        this.ctx.strokeStyle = this.settings.extremeMode ? '#FF9999' : '#87CEEB';
        this.ctx.lineWidth = 3;
        this.ctx.strokeRect(buttonX, buttonY, buttonWidth, buttonHeight);

        // Toggle text
        this.ctx.fillStyle = this.settings.extremeMode ? '#D63384' : '#0969DA';
        this.ctx.font = `bold ${fontSize}px Comic Sans MS, cursive, sans-serif`;
        const modeText = this.settings.extremeMode ? '🔥 Extreme Mode: ON 🔥' : '😊 Extreme Mode: OFF 😊';
        this.ctx.fillText(modeText, centerX, buttonY + 32);

        // Description with cute styling
        this.ctx.font = `${fontSize * 0.7}px Comic Sans MS, cursive, sans-serif`;
        this.ctx.fillStyle = '#8E44AD';
        if (this.settings.extremeMode) {
            this.ctx.fillText('👹 Monsters are super fast! 👹', centerX, centerY + 15);
        } else {
            this.ctx.fillText('🐌 Monsters move slowly 🐌', centerX, centerY + 15);
        }

        // Back button with playful design
        const backButtonY = centerY + 80;
        this.ctx.fillStyle = '#B3E5D1';
        this.ctx.fillRect(buttonX, backButtonY, buttonWidth, buttonHeight);

        this.ctx.strokeStyle = '#87CEEB';
        this.ctx.lineWidth = 3;
        this.ctx.strokeRect(buttonX, backButtonY, buttonWidth, buttonHeight);

        this.ctx.fillStyle = '#2E8B57';
        this.ctx.font = `bold ${fontSize}px Comic Sans MS, cursive, sans-serif`;
        this.ctx.fillText('🏠 Back to Game 🏠', centerX, backButtonY + 32);

        this.ctx.textAlign = 'left'; // Reset alignment
    }

    gameLoop() {
        this.update();
        this.render();
        requestAnimationFrame(() => this.gameLoop());
    }
}

// Start the game when page loads
window.addEventListener('load', () => {
    new PyjamaPatrol();
});