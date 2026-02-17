import React, { useEffect, useRef } from 'react';

const AsciiWeather = ({ weatherCode }) => {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    
    // Set canvas size
    const resizeConsumer = () => {
       canvas.width = window.innerWidth;
       canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', resizeConsumer);
    resizeConsumer();

    let animationId;
    let particles = [];
    
    // Weather Type Logic
    let type = 'clear';
    // WMO codes:
    // Rain: 51-67, 80-82
    if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(weatherCode)) type = 'rain';
    // Snow: 71-77, 85, 86
    if ([71, 73, 75, 77, 85, 86].includes(weatherCode)) type = 'snow';
    // Thunder: 95-99 (treat as heavy rain with flash)
    if ([95, 96, 99].includes(weatherCode)) type = 'thunder';
    // Fog: 45, 48
    if ([45, 48].includes(weatherCode)) type = 'fog';

    if (type === 'clear') {
        ctx.clearRect(0,0, canvas.width, canvas.height);
        return () => window.removeEventListener('resize', resizeConsumer);
    }

    const createParticle = () => {
      const x = Math.random() * canvas.width;
      const y = -20; // Start above
      let limit = canvas.height;
      
      if (type === 'rain' || type === 'thunder') {
         // Rain drops
         return {
             x, y,
             speed: 15 + Math.random() * 10,
             char: Math.random() > 0.5 ? '|' : '/',
             opacity: 0.5 + Math.random() * 0.5
         };
      } else if (type === 'snow') {
         // Snow flakes
         return {
             x, y,
             speed: 1 + Math.random() * 2,
             sway: Math.random() * 0.05,
             char: Math.random() > 0.5 ? '*' : '.',
             opacity: 0.8
         };
      }
      return null;
    };

    const render = () => {
      // Fade effect (trail) or Clear
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Spawn
      const density = type === 'rain' || type === 'thunder' ? 5 : 1; 
      if (particles.length < (type === 'rain' ? 500 : 200)) {
          for(let i=0; i<density; i++) {
              const p = createParticle();
              if(p) particles.push(p);
          }
      }

      // Update & Draw
      ctx.font = '16px "Fira Code", monospace';
      
      particles.forEach((p, i) => {
        // Move
        p.y += p.speed;
        if (type === 'rain' || type === 'thunder') {
            p.x -= 0.5; // Wind
        }
        if (type === 'snow') {
            p.x += Math.sin(p.y * p.sway);
        }

        // Draw
        ctx.fillStyle = `rgba(102, 252, 241, ${p.opacity})`; // Term FG color
        ctx.fillText(p.char, p.x, p.y);

        // Reset if out of bounds (recycle for performance)
        if (p.y > canvas.height) {
            p.y = -20;
            p.x = Math.random() * canvas.width;
        }
      });

      // Thunder flash
      if (type === 'thunder' && Math.random() < 0.01) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
          ctx.fillRect(0,0, canvas.width, canvas.height);
      }
      
      animationId = requestAnimationFrame(render);
    };

    render();

    return () => {
        cancelAnimationFrame(animationId);
        window.removeEventListener('resize', resizeConsumer);
    };
  }, [weatherCode]);

  return <canvas ref={canvasRef} className="ascii-overlay" />;
};

export default AsciiWeather;
