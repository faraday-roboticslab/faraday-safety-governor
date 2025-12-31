// useFaradaySafety.ts
// Hook React pour Figma Make – Pont UI ↔ backend
// Faraday Robotics – European Sovereign Tactical AI

import { useEffect, useState } from "react";
import { FaradaySafetyEngine } from "../utils/faradaySafetyEngine";

const engine = new FaradaySafetyEngine();

export interface FaradaySafetyState {
  speedScale: number;
  tiltDeg: number;
  slamQuality: number;
  nearestObstacleM: number;
  mode: string;
  timestamp: number;
}

export function useFaradaySafety(intervalMs: number = 100): FaradaySafetyState {
  const [state, setState] = useState<FaradaySafetyState>(engine.getState());

  useEffect(() => {
    const timer = setInterval(() => {
      engine.update();
      setState(engine.getState());
    }, intervalMs);

    return () => clearInterval(timer);
  }, [intervalMs]);

  return state;
}
