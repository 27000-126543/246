/** @type {import('tailwindcss').Config} */

export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    container: {
      center: true,
    },
    extend: {
      colors: {
        space: {
          950: '#050B1A',
          900: '#0B1E3F',
          800: '#122A52',
          700: '#1A3A6B',
          600: '#234B87',
        },
        stardust: {
          gold: '#D4AF37',
          yellow: '#E6C84A',
        },
        ice: {
          400: '#4FC3F7',
          500: '#29B6F6',
          600: '#03A9F4',
        },
        lava: {
          400: '#FF8A65',
          500: '#FF6B35',
          600: '#F4511E',
        },
        habitable: {
          400: '#4DB6AC',
          500: '#26A69A',
          600: '#009688',
        },
      },
      fontFamily: {
        orbitron: ['Orbitron', 'sans-serif'],
        inter: ['Inter', 'sans-serif'],
      },
      backgroundImage: {
        'space-gradient': 'linear-gradient(135deg, #050B1A 0%, #0B1E3F 50%, #122A52 100%)',
        'star-pattern': 'radial-gradient(2px 2px at 20px 30px, rgba(255,255,255,0.3), transparent), radial-gradient(2px 2px at 60px 70px, rgba(255,255,255,0.2), transparent), radial-gradient(1px 1px at 50px 50px, rgba(255,255,255,0.4), transparent), radial-gradient(1px 1px at 130px 80px, rgba(255,255,255,0.2), transparent), radial-gradient(2px 2px at 90px 10px, rgba(255,255,255,0.3), transparent)',
      },
      boxShadow: {
        'glow-gold': '0 0 20px rgba(212, 175, 55, 0.3)',
        'glow-blue': '0 0 20px rgba(79, 195, 247, 0.3)',
        'glow-orange': '0 0 20px rgba(255, 107, 53, 0.4)',
        'glass': '0 8px 32px rgba(0, 0, 0, 0.3)',
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'twinkle': 'twinkle 4s ease-in-out infinite',
        'float': 'float 6s ease-in-out infinite',
      },
      keyframes: {
        twinkle: {
          '0%, 100%': { opacity: '0.3' },
          '50%': { opacity: '1' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-10px)' },
        },
      },
    },
  },
  plugins: [],
};
