
import React, { useRef, useEffect } from 'react';

// House ASCII Data (Static)
// Enhanced ASCII Art Variations
const HOUSE_VARIANTS = [
    // 0: Cabin
    [
        "                                 /\\",
        "                                /  \\",
        "                               /    \\",
        "                              /      \\",
        "                             /________\\",
        "                            |          |",
        "                           /|    /\\    |\\",
        "                          / |   /  \\   | \\",
        "                         /  |  /____\\  |  \\",
        "                        |   |  | .  |  |   |",
        "                        |   |  |  . |  |   |",
        "                        |   |__|____|__|   |",
        "                        |  __  __  __  __  |",
        "                        | |  ||  ||  ||  | |",
        "                        | |__||__||__||__| |",
        "                        |  __  __  __  __  |",
        "                        | |__||__||__||__| |",
        "________________________|__________________|____________________"
    ],
    // 1: Modern
    [
        "      ______________________",
        "     |                      |",
        "     |  [  ]   [  ]   [  ]  |",
        "     |                      |",
        "     |  ________   _______  |",
        "     | |   |    | |   |   | |",
        "     | |___|____| |___|___| |",
        "_____|______________________|_____"
    ],
    // 2: Castle
    [
        "      / \\                    / \\",
        "      | |                    | |",
        "     _|_|_                  _|_|_",
        "    |     |                |     |",
        "    |     |________________|     |",
        "    |     |                |     |",
        "    |  _  |   _   _   _    |  _  |",
        "    | | | |  | | | | | |   | | | |",
        "    | |_| |  |_| |_| |_|   | |_| |",
        "____|_____|________________|_____|____"
    ]
];

const CLOUD_ART = [
    "      .--.      ",
    "   .-(    ).    ",
    "  (___.__)__)   "
];

const BIRD_ART = [
    "   (  )   ",
    "  (    )  ",
    "   '..'   "
];

const TREE_VARIANTS = [
    // Pine Tree
    [
        "        /\\        ",
        "       /  \\       ",
        "      / '* \\      ",
        "     /      \\     ",
        "    /________\\    ",
        "      /  .. \\     ",
        "     /______ \\    ",
        "        ||        ",
        "        ||        "
    ],
    // Oak/Round Tree
    [
        "       .---.      ",
        "     _(     )_    ",
        "    (_   .   _)   ",
        "      /  _  \\     ",
        "     |__| |__|    "
    ]
];

const SUN_ART = {
    rays1: [
        "      \\   |   /      ",
        "       \\  |  /       ",
        "   -- (  ^_^  ) --   ",
        "       /  |  \\       ",
        "      /   |   \\      "
    ],
    rays2: [
        "   \\    |    /   ",
        "    \\   |   /    ",
        " --  (  -.-  )  -- ",
        "    /   |   \\    ",
        "   /    |    \\   "
    ]
};

const MOON_ART = [
    "      _.._       ",
    "    .' .-'`      ",
    "   /  (   .      ",
    "   |  | .  *     ",
    "   \\  \\    .     ",
    "    '._`-.       "
];



const AsciiScene = ({ weatherCode, isDay, lightningTrigger, houseIndex = 0 }) => {
    const canvasRef = useRef(null);
    
    // State in Refs to allow manipulation without loop restart
    const sceneState = useRef({
        particles: [],
        clouds: [],
        birds: [],
        activeLightning: null,
        type: 'clear',
        time: 0
    });

    // Manual Lightning Trigger
    useEffect(() => {
        if (lightningTrigger > 0 && canvasRef.current) {
             const canvas = canvasRef.current;
             const startX = Math.random() * canvas.width;
             const path = [{x: startX, y: 0}];
             let cx = startX, cy = 0;
             while (cy < canvas.height) {
                 cy += Math.random() * 30 + 10;
                 cx += (Math.random() - 0.5) * 80;
                 path.push({x: cx, y: cy});
             }
             sceneState.current.activeLightning = { path, life: 20 };
        }
    }, [lightningTrigger]);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        let animationId;
        
        let type = 'clear';
        if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(weatherCode)) type = 'rain';
        if ([71, 73, 75, 77, 85, 86].includes(weatherCode)) type = 'snow';
        if ([95, 96, 99].includes(weatherCode)) type = 'thunder';
        if ([45, 48].includes(weatherCode)) type = 'fog';
        
        sceneState.current.type = type;

        // Init clouds if empty
        if (sceneState.current.clouds.length === 0) {
            const cloudCount = (type === 'clear' ? 1 : (type === 'fog' ? 4 : 6));
            for(let i=0; i<cloudCount; i++) {
                sceneState.current.clouds.push({
                    x: Math.random() * canvas.width,
                    y: Math.random() * (canvas.height/3),
                    speed: (type === 'thunder' ? 1.0 : 0.1) + Math.random() * 0.3
                });
            }
        }

        // Init Birds
        if (sceneState.current.birds.length === 0 && (type === 'clear' || type === 'fog')) {
             for(let i=0; i<3; i++) {
                 sceneState.current.birds.push({
                     x: Math.random() * canvas.width,
                     y: 50 + Math.random() * 100,
                     speed: 1 + Math.random() * 1
                 });
             }
        }
        
        const resize = () => {
             canvas.width = window.innerWidth;
             canvas.height = window.innerHeight;
        };
        window.addEventListener('resize', resize);
        resize();

        const createParticle = () => {
            const x = Math.random() * canvas.width;
            const y = -20;
            if (type === 'rain' || type === 'thunder') {
                return { 
                    x, y, 
                    speed: 12 + Math.random() * 4, 
                    char: Math.random() > 0.5 ? '/' : '|', 
                    color: '#66fcf1' 
                };
            }
            if (type === 'snow') {
                return { 
                    x, y, 
                    speed: 1 + Math.random() * 2, 
                    sway: Math.random() * 2, 
                    char: Math.random() > 0.5 ? '*' : '.', 
                    color: '#fff' 
                };
            }
            return null;
        };

        const drawObjects = (ctx, w, h) => {
             const charW = ctx.measureText(" ").width;

             const drawHouse = (x, y, scale = 1, variantIndex = 0, color = '#888') => {
                ctx.font = `${16 * scale}px "Fira Code", monospace`;
                ctx.fillStyle = color;
                const art = HOUSE_VARIANTS[variantIndex % HOUSE_VARIANTS.length];
                const lineHeight = 18 * scale;
                art.forEach((line, i) => {
                    ctx.fillText(line, x, y + (i * lineHeight));
                });
             };

             const drawTree = (x, y, scale = 1, variantIndex = 0) => {
                 ctx.font = `${16 * scale}px "Fira Code", monospace`;
                 ctx.fillStyle = '#2e8b57';
                 const art = TREE_VARIANTS[variantIndex % TREE_VARIANTS.length];
                 const lineHeight = 18 * scale;
                 art.forEach((line, i) => {
                     ctx.fillText(line, x, y + (i * lineHeight));
                 });
             };

             // === BACKGROUND (FAR) ===
             // Small houses & trees high up
             drawHouse(w * 0.15, h - 350, 0.5, 0, '#666');
             drawHouse(w * 0.85, h - 340, 0.5, 2, '#666');
             drawTree(w * 0.1, h - 330, 0.6, 0);
             drawTree(w * 0.9, h - 320, 0.6, 1);
             drawTree(w * 0.5, h - 320, 0.5, 0);

             // === MIDGROUND (MEDIUM) ===
             drawHouse(w * 0.3, h - 280, 0.75, 1, '#777');
             drawHouse(w * 0.7, h - 275, 0.75, 0, '#777');

             // === FOREGROUND (NEAR) ===
             // Ground
             const groundY = h - 60;
             ctx.fillStyle = '#1a1a1a'; // Darker ground for contrast
             ctx.fillRect(0, groundY, w, 60);

             // River
             ctx.fillStyle = '#44f';
             ctx.font = '16px monospace';
             ctx.fillText("~~~~~~ RIVER ~~~~~~", w/2 - 100, h - 20);
             
             // Big Houses
             // We adjust Y based on scale so feet sit on ground. 
             // Just approximate: scale 1.2 => ~250px height
             drawHouse(w * 0.2, h - 250, 1.2, houseIndex, '#999');
             drawHouse(w * 0.6, h - 260, 1.3, houseIndex + 1, '#aaa');

             // Big Trees (Very close)
             drawTree(20, h - 220, 1.4, 0);
             drawTree(w - 150, h - 230, 1.5, 1);
        };

        const drawSky = (ctx, w, h) => {
             if (type === 'rain' || type === 'thunder') return; 

             const t = sceneState.current.time || 0;
             const x = w - 200;
             const yOffset = Math.sin(t * 0.05) * 10;
             const sunRotate = Math.floor(t * 0.1) % 2 === 0;

             const y = 100 + yOffset;
             
             ctx.font = '20px monospace';
             if (isDay) {
                 ctx.fillStyle = '#ffaa00'; 
                 const art = sunRotate ? SUN_ART.rays1 : SUN_ART.rays2;
                 art.forEach((line, i) => ctx.fillText(line, x - 50, y + (i*15)));
             } else {
                 ctx.fillStyle = '#ececf4';
                 MOON_ART.forEach((line, i) => ctx.fillText(line, x, y + (i*15)));
             }
        };

        const loop = () => {
            const st = sceneState.current;
            st.time = (st.time || 0) + 0.05;

            ctx.fillStyle = '#0b0c10'; 
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            drawSky(ctx, canvas.width, canvas.height);
            
            ctx.fillStyle = (type === 'rain' || type === 'thunder') ? '#445' : '#778';
            ctx.font = '16px monospace';
            st.clouds.forEach(c => {
                 c.x += c.speed;
                 if (c.x > canvas.width) c.x = -150;
                 CLOUD_ART.forEach((line, i) => ctx.fillText(line, c.x, c.y + (i * 15)));
            });
            
            // Birds
            if (type !== 'rain' && type !== 'thunder') {
                ctx.fillStyle = '#fff';
                ctx.font = '12px monospace';
                st.birds.forEach(b => {
                    b.x += b.speed;
                    if (b.x > canvas.width) b.x = -50;
                    b.y += Math.sin(b.x * 0.05) * 0.5; 
                    ctx.fillText("v", b.x, b.y);
                    ctx.fillText("v", b.x+5, b.y-2);
                });
            }

            drawObjects(ctx, canvas.width, canvas.height);

            if (type !== 'clear' && type !== 'fog') {
                const density = type === 'rain' || type === 'thunder' ? 0.3 : 0.1;
                if (Math.random() < density) {
                    for(let i=0; i < (type==='rain'? 5 : 2); i++) {
                        const p = createParticle();
                        if (p) st.particles.push(p);
                    }
                }
            }

            ctx.font = '16px monospace';
            for (let i = st.particles.length - 1; i >= 0; i--) {
                const p = st.particles[i];
                p.y += p.speed;
                if (type === 'snow') p.x += Math.sin(p.y * 0.05);
                if (type === 'rain' || type === 'thunder') p.x -= 0.5;
                
                ctx.fillStyle = p.color;
                ctx.fillText(p.char, p.x, p.y);
                if (p.y > canvas.height) st.particles.splice(i, 1);
            }
            
            // Lightning
            if (st.activeLightning) {
                 ctx.strokeStyle = '#fff';
                 ctx.lineWidth = 2;
                 ctx.shadowBlur = 10;
                 ctx.shadowColor = '#fff';
                 ctx.beginPath();
                 ctx.moveTo(st.activeLightning.path[0].x, st.activeLightning.path[0].y);
                 st.activeLightning.path.forEach(p => ctx.lineTo(p.x, p.y));
                 ctx.stroke();
                 ctx.shadowBlur = 0;
                 ctx.fillStyle = `rgba(255, 255, 255, ${st.activeLightning.life * 0.05})`; 
                 ctx.fillRect(0, 0, canvas.width, canvas.height);
                 st.activeLightning.life--;
                 if (st.activeLightning.life <= 0) st.activeLightning = null;
            } else {
                 let chance = 0;
                 if (type === 'thunder') chance = 0.01;
                 if (type === 'rain') chance = 0.001;
                 if (Math.random() < chance) {
                     const startX = Math.random() * canvas.width;
                     const path = [{x: startX, y: 0}];
                     let cx = startX, cy = 0;
                     while (cy < canvas.height) {
                         cy += Math.random() * 30 + 10;
                         cx += (Math.random() - 0.5) * 80;
                         path.push({x: cx, y: cy});
                     }
                     st.activeLightning = { path, life: 20 };
                 }
            }
            animationId = requestAnimationFrame(loop);
        };
        loop();

        return () => {
             cancelAnimationFrame(animationId);
             window.removeEventListener('resize', resize);
        };
    }, [weatherCode, isDay, houseIndex]); // houseIndex dependency to redraw

    return <canvas ref={canvasRef} className="ascii-scene" />;
};

export default AsciiScene;
