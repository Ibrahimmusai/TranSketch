/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { OrbitControls, PerspectiveCamera } from '@react-three/drei';
import { Canvas, useFrame } from '@react-three/fiber';
import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';

// --- Constants & Utilities ---

const PARTICLE_COUNT = 3000;
const DURATION = 1.2;

// Utility to generate points for digits
const getDigitPoints = (digit: string): number[] => {
  const points: number[] = [];
  const size = 3;
  
  // Very basic pixel-art style point mapping for 0-9
  const digitMaps: Record<string, number[][]> = {
    '0': [[1,1,1], [1,0,1], [1,0,1], [1,0,1], [1,1,1]],
    '1': [[0,1,0], [0,1,0], [0,1,0], [0,1,0], [0,1,0]],
    '2': [[1,1,1], [0,0,1], [1,1,1], [1,0,0], [1,1,1]],
    '3': [[1,1,1], [0,0,1], [1,1,1], [0,0,1], [1,1,1]],
    '4': [[1,0,1], [1,0,1], [1,1,1], [0,0,1], [0,0,1]],
    '5': [[1,1,1], [1,0,0], [1,1,1], [0,0,1], [1,1,1]],
    '6': [[1,1,1], [1,0,0], [1,1,1], [1,0,1], [1,1,1]],
    '7': [[1,1,1], [0,0,1], [0,0,1], [0,0,1], [0,0,1]],
    '8': [[1,1,1], [1,0,1], [1,1,1], [1,0,1], [1,1,1]],
    '9': [[1,1,1], [1,0,1], [1,1,1], [0,0,1], [1,1,1]],
  };

  const map = digitMaps[digit] || digitMaps['0'];
  const rows = map.length;
  const cols = map[0].length;

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    // Randomly pick a "filled" cell in the digit map
    let r, c;
    do {
      r = Math.floor(Math.random() * rows);
      c = Math.floor(Math.random() * cols);
    } while (map[r][c] === 0);

    // Add noise within the cell
    const x = (c / cols - 0.5) * size + (Math.random() - 0.5) * (size / cols);
    const y = (0.5 - r / rows) * size + (Math.random() - 0.5) * (size / rows);
    const z = (Math.random() - 0.5) * 0.2;
    points.push(x, y, z);
  }
  return points;
};

// Generate points for the "Draft Sketch" shape from identity image
const getSketchPoints = (): number[] => {
  const points: number[] = [];
  
  // The sketch has:
  // 1. A main vertical axis
  // 2. A complex intertwined geometric shape (triangular prism-ish)
  
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const section = Math.random();
    let x, y, z;

    if (section < 0.2) {
      // Vertical axis line
      x = (Math.random() - 0.5) * 0.05;
      y = (Math.random() - 0.5) * 6;
      z = (Math.random() - 0.5) * 0.05;
    } else if (section < 0.6) {
      // The lower "prism" base
      const t = Math.random();
      const angle = Math.random() * Math.PI * 2;
      const radius = 1.5 * t;
      x = Math.cos(angle) * radius - radius * 0.5;
      y = (Math.random() - 0.5) * 2 - 1;
      z = Math.sin(angle) * radius * 0.3;
    } else {
      // The upward "flourish" lines
      const t = Math.random();
      x = t * 2 - 1;
      y = Math.pow(t, 2) * 3 - 1;
      z = Math.sin(t * 10) * 0.5;
    }

    points.push(x, y, z);
  }
  return points;
};

// --- Components ---

function MorphingParticles({ targetType }: { targetType: string }) {
  const pointsRef = useRef<THREE.Points>(null!);
  
  // Initial positions
  const initialPositions = useMemo(() => new Float32Array(getSketchPoints()), []);
  
  // Current target positions
  const [targetPositions, setTargetPositions] = useState(initialPositions);
  
  // Update targets when targetType changes
  useEffect(() => {
    if (targetType === 'sketch') {
      setTargetPositions(new Float32Array(getSketchPoints()));
    } else {
      setTargetPositions(new Float32Array(getDigitPoints(targetType)));
    }
  }, [targetType]);

  // Handle interpolation in the frame loop (Lerp)
  useFrame((state, delta) => {
    const positionAttr = pointsRef.current.geometry.attributes.position;
    const currentArray = positionAttr.array as Float32Array;
    
    let needsUpdate = false;
    const lerpFactor = Math.min(delta * 4, 1); // Speed of morphing

    for (let i = 0; i < PARTICLE_COUNT * 3; i++) {
      const diff = targetPositions[i] - currentArray[i];
      if (Math.abs(diff) > 0.001) {
        currentArray[i] += diff * lerpFactor;
        needsUpdate = true;
      }
    }

    if (needsUpdate) {
      positionAttr.needsUpdate = true;
    }

    // Dynamic rotation requested by user
    pointsRef.current.rotation.y += delta * 0.2;
    pointsRef.current.rotation.x += delta * 0.1;
  });

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          count={PARTICLE_COUNT}
          array={initialPositions}
          itemSize={3}
        />
      </bufferGeometry>
      <pointsMaterial
        size={0.035}
        color="#6b21a8" // Deep purple matching the sketch ink
        transparent
        opacity={0.8}
        sizeAttenuation
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}

export default function App() {
  const [currentMode, setCurrentMode] = useState<'sketch' | number>('sketch');

  const cycleNext = useCallback(() => {
    setCurrentMode(prev => {
      if (prev === 'sketch') return 0;
      if (prev === 9) return 'sketch';
      return (prev as number) + 1;
    });
  }, []);

  const cyclePrev = useCallback(() => {
    setCurrentMode(prev => {
      if (prev === 'sketch') return 9;
      if (prev === 0) return 'sketch';
      return (prev as number) - 1;
    });
  }, []);

  const reset = () => setCurrentMode('sketch');

  return (
    <div className="relative w-full h-screen bg-[#fafafa] overflow-hidden font-sans text-[#141414]">
      {/* Background Texture/Paper feel */}
      <div 
        className="absolute inset-0 opacity-10 pointer-events-none"
        style={{
          backgroundImage: `linear-gradient(#141414 1px, transparent 1px)`,
          backgroundSize: '100% 40px'
        }}
      />

      {/* 3D Viewport */}
      <div className="absolute inset-0 z-0">
        <Canvas dpr={[1, 2]}>
          <PerspectiveCamera makeDefault position={[0, 0, 8]} fov={50} />
          <ambientLight intensity={0.5} />
          <pointLight position={[10, 10, 10]} />
          
          <MorphingParticles targetType={currentMode === 'sketch' ? 'sketch' : currentMode.toString()} />
          
          <OrbitControls 
            enablePan={false} 
            enableZoom={true} 
            minDistance={4} 
            maxDistance={12}
            autoRotate={false}
          />
        </Canvas>
      </div>

      {/* UI Overlay */}
      <div className="absolute inset-0 flex flex-col justify-between p-8 pointer-events-none">
        {/* Header */}
        <div className="flex justify-between items-start pointer-events-auto">
          <div className="space-y-1">
            <h1 className="text-4xl font-black uppercase tracking-tighter leading-none">
              Morphing<br />Sketch
            </h1>
            <p className="text-xs font-mono opacity-50 uppercase tracking-widest">
              Identity Transition / 3D Simulation
            </p>
          </div>
          <motion.div 
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={reset}
            className="flex items-center gap-2 px-4 py-2 bg-white border border-[#141414] shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] cursor-pointer"
          >
            <RotateCcw size={16} />
            <span className="text-xs font-bold uppercase">Reset Sketch</span>
          </motion.div>
        </div>

        {/* Center Indicator */}
        <div className="flex-1 flex items-center justify-center">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentMode}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 0.2, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="text-[20vw] font-black leading-none pointer-events-none select-none"
            >
              {currentMode === 'sketch' ? 'Ø' : currentMode}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Controls */}
        <div className="flex justify-between items-end pointer-events-auto">
          <div className="flex gap-4">
            <ControlButton icon={<ChevronLeft size={24} />} onClick={cyclePrev} label="Prev" />
            <ControlButton icon={<ChevronRight size={24} />} onClick={cycleNext} label="Next" />
          </div>
          
          <div className="text-right">
            <p className="text-xs font-mono font-bold uppercase">
              Current state
            </p>
            <p className="text-2xl font-black uppercase tracking-tight">
              {currentMode === 'sketch' ? 'Initial Drawing' : `Digit ${currentMode}`}
            </p>
          </div>
        </div>
      </div>

      {/* Interaction Warning */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 text-[10px] uppercase tracking-[0.2em] font-bold opacity-30 pointer-events-none">
        Click and Drag to Explore Perspective
      </div>
    </div>
  );
}

function ControlButton({ icon, onClick, label }: { icon: React.ReactNode, onClick: () => void, label: string }) {
  return (
    <motion.button
      whileHover={{ y: -4, x: -4, boxShadow: '8px 8px 0px 0px rgba(0,0,0,1)' }}
      whileTap={{ y: 0, x: 0, boxShadow: '0px 0px 0px 0px rgba(0,0,0,1)' }}
      onClick={onClick}
      className="flex flex-col items-center justify-center w-16 h-16 bg-white border-2 border-[#141414] shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] transition-all"
    >
      {icon}
      <span className="text-[8px] uppercase font-bold mt-1">{label}</span>
    </motion.button>
  );
}
