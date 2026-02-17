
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
    "      .--.",
    "   .-(    ).",
    "  (___.__)__)"
];

const BIRD_ART = [
    "   (  )   ",
    "  (    )  ",
    "   '..'   " // Simpler bird
];
const TREE_ART = [
    "       /\\       ",
    "      /  \\      ",
    "     /    \\     ",
    "    /______\\    ",
    "       ||       ",
    "       ||       "
];



const AsciiScene = ({ weatherCode, isDay, lightningTrigger, houseIndex = 0 }) => {
    const canvasRef = useRef(null);
    
    // State in Refs to allow manipulation without loop restart
    const sceneState = useRef({
        particles: [],
        clouds: [],
        birds: [],
        activeLightning: null,
        type: 'clear'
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
        
        // Reset/Init Clouds if needed (or keep persistent?)
        // Let's reset clouds only when weather changes significantly
        // For simplicity, we re-eval 'type' here but we can clear particles if we want.
        
        let type = 'clear';
        if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(weatherCode)) type = 'rain';
        if ([71, 73, 75, 77, 85, 86].includes(weatherCode)) type = 'snow';
        if ([95, 96, 99].includes(weatherCode)) type = 'thunder';
        if ([45, 48].includes(weatherCode)) type = 'fog';
        
        sceneState.current.type = type;

        // Init clouds if empty
        if (sceneState.current.clouds.length === 0) {
            // "clouth bohot jayada hi aa rha hai" -> Reduce count significantly
            // Clear: 1, Fog: 4, Storm: 6 (was 2, 8, 12)
            const cloudCount = (type === 'clear' ? 1 : (type === 'fog' ? 4 : 6));
            for(let i=0; i<cloudCount; i++) {
                sceneState.current.clouds.push({
                    x: Math.random() * canvas.width,
                    y: Math.random() * (canvas.height/3),
                    speed: (type === 'thunder' ? 1.0 : 0.1) + Math.random() * 0.3
                });
            }
        }

        // Init Birds (Only clear/cloudy, not storms)
        if (sceneState.current.birds.length === 0 && (type === 'clear' || type === 'fog')) {
             for(let i=0; i<3; i++) {
                 sceneState.current.birds.push({
                     x: Math.random() * canvas.width,
                     y: 50 + Math.random() * 100,
                     speed: 1 + Math.random() * 1
                 });
             }
        }
        
        // ... (resize listener) ...
        const resize = () => {
             canvas.width = window.innerWidth;
             canvas.height = window.innerHeight;
        };
        window.addEventListener('resize', resize);
        resize();

        // Helper functions (createParticle, Draw funcs) need to use 'type' from scope or ref
        // We use 'type' variable here which is closure-scoped to this useEffect run.
        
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

        // Re-declare draw functions here or pull from outer scope? 
        // Keeping them here for access to 'isDay'
        const drawObjects = (ctx, w, h) => {
             ctx.font = '16px "Fira Code", monospace';
             const charW = ctx.measureText(" ").width;

             // Removed Background Trees (User request: "houses ke piche tree nikal do")
             
             // Far small houses (Background Village)
             ctx.font = '12px "Fira Code", monospace';
             ctx.fillStyle = '#555';
             // More distant houses scattered
             const farHouses = [100, 250, w-100, w-250, w/2 - 300, w/2 + 300];
             farHouses.forEach(fx => {
                 ctx.fillText("/\\", fx, h - 220);
                 ctx.fillText("||", fx, h - 210);
             });
            
             ctx.font = '16px "Fira Code", monospace';

             // Main Village Layer
             const variant = HOUSE_VARIANTS[houseIndex % HOUSE_VARIANTS.length];
             const houseW = variant[variant.length-1].length * charW;
             const spacing = houseW + 100; // Reduced spacing slightly to fit 5 houses
             const groundY = h - 60; // Lifted for river

             // Draw River
             ctx.fillStyle = '#44f';
             ctx.fillText("~~~~~~ RIVER ~~~~~~", w/2 - 100, h - 20);
             ctx.fillText(" ~ ~ ~ ~ ~ ~ ~ ~ ~ ", w/2 - 120, h - 10);
             // Full width river lines
             ctx.fillStyle = '#113';
             ctx.fillRect(0, h-40, w, 40); // River base
             ctx.fillStyle = '#33f';
             for (let i=-50; i<w; i+=40) ctx.fillText("~", i, h-25);
             for (let i=-30; i<w; i+=40) ctx.fillText("~", i, h-10);

             // Draw Ground
             ctx.fillStyle = '#2b2b2b';
             ctx.fillRect(0, groundY, w, 20);

             // Draw Houses on Ground (5 Houses now)
             ctx.fillStyle = '#888';
             const positions = [
                 (w / 2) - (houseW / 2),                   // Center
                 (w / 2) - (houseW / 2) - spacing,         // Left 1
                 (w / 2) - (houseW / 2) + spacing,         // Right 1
                 (w / 2) - (houseW / 2) - (spacing * 2),   // Left 2
                 (w / 2) - (houseW / 2) + (spacing * 2)    // Right 2
             ];

             positions.forEach((startX, posIndex) => {
                 const currentVariant = HOUSE_VARIANTS[(houseIndex + posIndex) % HOUSE_VARIANTS.length];
                 const currentHouseW = currentVariant[currentVariant.length-1].length * charW;
                 const centeredX = startX + (houseW - currentHouseW)/2; 
                 const startY = groundY - (currentVariant.length * 20);
                 currentVariant.forEach((line, i) => ctx.fillText(line, centeredX, startY + (i * 20)));
             });
             
             // Foreground Trees (Jungle feel) - Moved further to sides to not block
             ctx.fillStyle = '#2e8b57'; // SeaGreen
             // Left Cluster
             TREE_ART.forEach((line, i) => ctx.fillText(line, 10, h - 60 + (i*20))); 
             // Right Cluster
             TREE_ART.forEach((line, i) => ctx.fillText(line, w - 60, h - 60 + (i*20))); 
        };

        const drawSky = (ctx, w, h) => {
             if (type === 'rain' || type === 'thunder') return; // Hidden sun/moon

             const x = w - 200;
             const y = 80;
             ctx.font = '20px monospace';
             if (isDay) {
                 ctx.fillStyle = '#ffaa00'; // Warmer Sun
                 // "Sun bhi toh eyes jese dekha rha hai" -> Radiant Sun
                 ctx.fillText("      \\   |   /      ", x, y);
                 ctx.fillText("       . - .       ", x, y+15);
                 ctx.fillText("   -- (     ) --   ", x, y+30);
                 ctx.fillText("       ' - '       ", x, y+45);
                 ctx.fillText("      /   |   \\      ", x, y+60);
             } else {
                 ctx.fillStyle = '#ececf4';
                 // Moon
                 ctx.fillText("       _.._        ", x, y); 
                 ctx.fillText("     .' .-'`       ", x, y+15);
                 ctx.fillText("    /  /           ", x, y+30);
                 ctx.fillText("    |  |           ", x, y+45);
                 ctx.fillText("    '  '.          ", x, y+60);
                 ctx.fillText("     '._'`         ", x, y+75);
             }
        };

        const loop = () => {
            // Refs
            const st = sceneState.current;
            ctx.fillStyle = '#0b0c10'; 
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            drawSky(ctx, canvas.width, canvas.height);
            
            ctx.fillStyle = (type === 'rain' || type === 'thunder') ? '#445' : '#778';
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
                    b.y += Math.sin(b.x * 0.05) * 0.5; // Bobbing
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
                 ctx.fillStyle = `rgba(255, 255, 255, ${st.activeLightning.life * 0.05})`; // Flash
                 ctx.fillRect(0, 0, canvas.width, canvas.height);
                 st.activeLightning.life--;
                 if (st.activeLightning.life <= 0) st.activeLightning = null;
            } else {
                 // Random spawn
                 let chance = 0;
                 if (type === 'thunder') chance = 0.01;
                 if (type === 'rain') chance = 0.001;
                 if (Math.random() < chance) {
                     // Auto spawn logic repeated? 
                     // Or just trigger via ref?
                     // Let's duplicate generation logic for simplicity or extract it?
                     // Just duplicate briefly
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
