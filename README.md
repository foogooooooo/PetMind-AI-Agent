# PetMind - Pet Soul Photographer

<div align="center">

[![React](https://img.shields.io/badge/React-18.3.1-blue)](https://reactjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0+-blue)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-6.0.7-yellow)](https://vitejs.dev/)
[![TensorFlow.js](https://img.shields.io/badge/TensorFlow.js-4.22.0-orange)](https://www.tensorflow.org/js)
[![License](https://img.shields.io/badge/License-MIT-green)](LICENSE)

**AI-powered pet emotion analysis and monologue generation app**

</div>

## 🐾 Overview

PetMind is a cutting-edge web application that captures the "soul" of pets through AI-powered emotion analysis and personality-driven monologue generation. Built with a focus on user experience and AI accuracy, it transforms ordinary pet photos into meaningful emotional snapshots.

### Core Philosophy
> "Turning waiting into ritual, delay into anticipation."

Instead of real-time AI detection that keeps users waiting passively, PetMind embraces a **Snapshot Mode** where users actively compose and capture photos, then experience a 5-7 second "reading ritual" that reveals their pet's inner thoughts.

## ✨ Features

### 📸 Smart Composition Assistant
- **Real-time pet detection** using TensorFlow.js COCO-SSD model
- **Viewfinder color guidance** (green when composition is optimal)
- **Active user control** - you decide when to capture the perfect moment

### 🎭 Emotion Analysis & Personality Dispatch
- **Two-step AI pipeline**: Emotion analysis → Personality-driven monologue generation
- **Breed-based persona system** (15+ distinct pet personalities)
- **Visual trait modifiers** for nuanced emotional expression
- **Contrast detection** for human-pet interaction scenes

### 🎬 Reading Ritual Experience
- **Engaging 3-phase animation sequence**: Darkroom → Neural Scan → Typewriter Decode
- **Sound effects** for shutter, pop reveal, and typewriter sounds
- **Offline fallback** ensures functionality without internet

### 🖼️ Result & Sharing
- **Animated monologue bubbles** positioned intelligently
- **Poster generator** with beautiful layouts
- **One-click sharing** capabilities

## 🛠️ Tech Stack

| Layer | Technology |
|-------|------------|
| **Frontend Framework** | React 18 + TypeScript |
| **Build Tool** | Vite 6 |
| **AI/ML** | TensorFlow.js, COCO-SSD (local), GPT-4o/Claude (cloud) |
| **State Management** | Zustand |
| **Animations** | Framer Motion |
| **Styling** | CSS Modules + Custom Properties |
| **Build Tools** | Vite, ESLint, TypeScript |

## 🚀 Getting Started

### Prerequisites
- Node.js 18+ and npm/yarn/pnpm
- Git
- Modern web browser with WebGL support (for local AI model)

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd petmind
   ```

2. **Install dependencies**
   ```bash
   npm install
   # or
   yarn install
   # or
   pnpm install
   ```

3. **Set up environment variables**
   ```bash
   cp .env.example .env.local
   ```
   
   Edit `.env.local` and add your API keys:
   ```env
   # Vision API (Step 1: Emotion analysis)
   VITE_VISION_API_KEY=your_gpt4o_or_claude_api_key
   VITE_VISION_MODEL=gpt-4o  # or claude-opus-4-6
   
   # LLM API (Step 2: Monologue generation)
   VITE_LLM_API_KEY=your_gpt4o_mini_api_key  # optional, falls back to VISION_API_KEY
   VITE_LLM_MODEL=gpt-4o-mini
   ```

4. **Start the development server**
   ```bash
   npm run dev
   ```
   
   Open [http://localhost:5173](http://localhost:5173) in your browser.

## 📁 Project Structure

```
petmind/
├── public/           # Static assets
├── src/
│   ├── components/   # React components
│   │   ├── Camera/   # Camera view and viewfinder
│   │   ├── composition/  # Composition helpers
│   │   ├── result/   # Result display
│   │   ├── ritual/   # Reading ritual animation
│   │   └── ui/       # Shared UI components
│   ├── screens/      # Main screen components
│   ├── services/     # Business logic and AI services
│   ├── constants/    # Configuration and prompts
│   ├── hooks/        # Custom React hooks
│   ├── lib/          # Utility libraries
│   ├── store/        # Zustand state management
│   ├── styles/       # CSS and animations
│   └── utils/        # Helper functions
├── scripts/          # Build and deployment scripts
└── documentation/    # Project specifications
```

## 🔧 Configuration

### AI Pipeline Configuration
The application uses a two-step AI pipeline:

1. **Step 1: Emotion Analysis** (Vision API)
   - Model: GPT-4o or Claude Opus
   - Detail level: `high` for 2048px images
   - Timeout: 5000ms
   - Returns: Emotion, bounding boxes, visual traits

2. **Step 2: Monologue Generation** (LLM API)
   - Model: GPT-4o-mini (lightweight)
   - Timeout: 3000ms
   - Returns: 3 candidate monologues with personality

### Environment Variables
See `.env.example` for all available configuration options including:
- Image quality settings (max 2048px long edge)
- Local model thresholds
- Snapshot cooldown periods
- API timeouts and retry policies

## 🧪 Development

### Available Scripts
- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run preview` - Preview production build
- `npm run https:setup` - Set up local HTTPS certificates
- `npm run deploy` - Deploy to Tencent Cloud COS

### Key Development Files
- **`src/services/snapshotService.js`** - Core AI pipeline orchestration
- **`src/services/personalityService.js`** - Breed personality dispatch algorithm
- **`src/services/localDetectionService.js`** - TensorFlow.js pet detection
- **`src/constants/visionPrompts.js`** - AI prompt templates

### Architecture Notes
- **Snapshot Mode**: User-triggered AI analysis instead of automatic detection
- **Personality Dispatch Algorithm (PDA)**: Assigns voice presets based on breed and visual traits
- **Viewport Logic**: AI only analyzes what's visible in the frame (no outside assumptions)

## 📚 Documentation

- **[AI_SPEC.md](./AI_SPEC.md)** - Technical specifications for AI pipeline
- **[DESIGN_SPEC.md](./DESIGN_SPEC.md)** - UI/UX design and interaction specifications  
- **[COPY_SPEC.md](./COPY_SPEC.md)** - Brand voice and copywriting guidelines
- **[PRD.md](./PRD.md)** - Product requirements document
- **[PROJECT_BOARD.md](./PROJECT_BOARD.md)** - Project status and workflow

## 🤖 AI Capabilities

### Local Detection (Free, Client-side)
- **Model**: COCO-SSD Lite MobileNet v2 (~5.2MB)
- **Classes**: Cat, Dog (from COCO 80-class dataset)
- **Frequency**: 10fps (100ms intervals)
- **Purpose**: Composition assistance only (no auto-trigger)

### Cloud AI Pipeline (Paid, Server-side)
1. **Emotion Analysis**: High-detail image analysis for emotion, breed hints, and visual traits
2. **Monologue Generation**: Personality-driven text generation with breed-specific voices

### Personality System
- **15+ breed personas** with distinct voices (aristocrat, drama queen, gentle giant, etc.)
- **Visual trait modifiers** based on gaze, posture, and expression quality
- **Contrast detection** for emotional mismatches between pets and humans

## 🚢 Deployment

### Build for Production
```bash
npm run build
```

The build output will be in the `dist/` directory, optimized for static hosting.

### Deploy to Tencent Cloud COS
```bash
npm run deploy
```

Requires Tencent Cloud credentials configured in environment variables.

### Local HTTPS Setup (for camera API)
```bash
npm run https:setup
```

## 📊 Performance

- **Initial load**: < 3s (with cached TensorFlow.js model)
- **Local inference**: < 100ms per frame (WebGL accelerated)
- **Cloud analysis**: 5-7 seconds total (emotion + monologue generation)
- **Image size**: ≤ 1.5MB (2048px long edge, JPEG quality 0.90)

## 🧩 Browser Support

- **Chrome 90+** (recommended)
- **Firefox 88+**
- **Safari 15+** (with iOS camera limitations)
- **Edge 90+**

Requires WebGL support for TensorFlow.js acceleration.

## 🔒 Privacy & Security

- **No image storage**: Images are processed in real-time and not stored on servers
- **Local processing**: Pet detection happens entirely in the browser
- **API key management**: Keys are stored in environment variables, never in client code
- **HTTPS required**: Camera API only works over secure connections

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

Please read the [AI_SPEC.md](./AI_SPEC.md) and [DESIGN_SPEC.md](./DESIGN_SPEC.md) for architectural guidelines.

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🙏 Acknowledgments

- TensorFlow.js team for the COCO-SSD model
- OpenAI and Anthropic for their vision APIs
- The React and Vite communities for amazing tooling
- All the pets who inspired this project 🐶🐱

---

<div align="center">
  
**Made with ❤️ for pet lovers everywhere**

*"Every pet has a story. We just help them tell it."*

</div>