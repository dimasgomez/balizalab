import {
  DEFAULT_VEHICLE,
  PARKED_CURB_GAP,
  clamp,
  degToRad,
  evaluateClearances,
  getCarCorners,
  getTurningRadius,
  radToDeg,
} from './kinematics';
import {
  AutoPhaseStatus,
  CarState,
  MythItem,
  SimConfig,
  TechniqueDefinition,
  TechniqueId,
  VehicleSpec,
} from './types';

export const TECHNIQUES: TechniqueDefinition[] = [
  {
    id: 'classic-45',
    name: 'Baliza Clássica (3 Tempos · 45°)',
    shortName: 'Clássica 45°',
    summary:
      'Referência de autoescola: entra em ré com esterço total até 45°, alinha reto na diagonal e contra-esterça quando o bico livra o carro da frente.',
    recommendedSpotMin: 5.75,
    defaultAlignment: 'bumper-bumper',
    defaultLateralGap: 0.60,
    entryAngleNote: '45° com trecho reto intermediário',
  },
  {
    id: 's-curve',
    name: 'Curva em S Contínua (Geometria Pura)',
    shortName: 'Curva em S',
    summary:
      'Alinha o eixo traseiro ao para-choque e calcula o ângulo exato de inflexão geométrica, invertendo a direção sem desperdiçar espaço com trecho reto.',
    recommendedSpotMin: 5.50,
    defaultAlignment: 'rear-axle-bumper',
    defaultLateralGap: 0.55,
    entryAngleNote: 'Inflexão calculada θ* = arccos(1 − Δy / 2R)',
  },
  {
    id: 'shallow-35',
    name: 'Entrada Rasa (35° · Rua Estreita)',
    shortName: 'Entrada 35°',
    summary:
      'Parte mais próximo lateralmente (45 cm) e limita a entrada a 35°, reduzindo o avanço do balanço dianteiro sobre a faixa de tráfego.',
    recommendedSpotMin: 5.95,
    defaultAlignment: 'rear-axle-bumper',
    defaultLateralGap: 0.45,
    entryAngleNote: '35° com menor invasão de faixa',
  },
  {
    id: 'mirror-myth',
    name: 'Mito: Retrovisor com Retrovisor',
    shortName: 'Mito Retrovisor',
    summary:
      'Simula o hábito popular de alinhar retrovisor com retrovisor contra um sedã à frente — evidenciando o deslocamento do eixo traseiro e o risco de toque.',
    recommendedSpotMin: 6.30,
    defaultAlignment: 'mirror-mirror',
    defaultLateralGap: 0.55,
    entryAngleNote: '45° a partir de referência deslocada',
  },
  {
    id: 'multi-point',
    name: 'Ajuste Multi-Manobra (Vaga Extrema)',
    shortName: 'Vaga Extrema',
    summary:
      'Para vagas menores que o limite de 1 tempo (ex.: 5,10 m): combina entrada inicial com micro-correções frente/ré até alinhar a 20 cm do meio-fio.',
    recommendedSpotMin: 4.95,
    defaultAlignment: 'rear-axle-bumper',
    defaultLateralGap: 0.50,
    entryAngleNote: 'Múltiplas inversões dentro da vaga',
  },
];

export const MYTHS: MythItem[] = [
  {
    id: 'myth-mirror',
    number: '01',
    mythTitle: '“O segredo da baliza é sempre alinhar retrovisor com retrovisor.”',
    verdict: 'Mito geométrico',
    explanation:
      'O carro não gira em torno do retrovisor — ele pivota sobre o eixo traseiro. Quando o carro da frente é um sedã ou SUV com capô e porta-malas mais longos, alinhar retrovisores desloca seu eixo traseiro até 70 cm adiante do ponto ideal.',
    physicsTakeaway:
      'Use o eixo traseiro (ou a coluna traseira/roda traseira) alinhado ao para-choque traseiro do carro da frente: essa referência independe do comprimento do outro veículo.',
    demoLabel: 'Testar mito em vaga de 5,85 m',
    demoConfig: {
      spotLength: 5.85,
      maxSteerDeg: 36,
      initialLateralGap: 0.55,
      startAlignment: 'mirror-mirror',
      steeringMode: 'static',
    },
    demoTechnique: 'mirror-myth',
    compareTechnique: 's-curve',
  },
  {
    id: 'myth-rolling-steer',
    number: '02',
    mythTitle: '“Virar o volante devagar com o carro já andando dá no mesmo.”',
    verdict: 'Consome até 60 cm da vaga',
    explanation:
      'Enquanto o carro se move com o volante ainda girando, as rodas descrevem uma espiral de transição (clotóide) em vez do círculo de raio mínimo. Essa transição aumenta o raio efetivo e faz o carro precisar de uma vaga bem maior.',
    physicsTakeaway:
      'Em vagas apertadas, esterce totalmente antes de soltar o freio (esterço estático). Teste alternando entre “Estático” e “Em movimento” na mesma vaga.',
    demoLabel: 'Testar volante em movimento (5,85 m)',
    demoConfig: {
      spotLength: 5.85,
      maxSteerDeg: 36,
      initialLateralGap: 0.55,
      startAlignment: 'rear-axle-bumper',
      steeringMode: 'rolling',
    },
    demoTechnique: 's-curve',
  },
  {
    id: 'myth-close-gap',
    number: '03',
    mythTitle: '“Quanto mais colado ao carro da frente ao começar, melhor.”',
    verdict: 'Aumenta o risco de raspão',
    explanation:
      'Por causa do balanço dianteiro, o canto dianteiro direito descreve um arco maior que o das rodas. Começar colado (< 35 cm) reduz drasticamente o ângulo útil antes do bico encostar na traseira do carro estacionado.',
    physicsTakeaway:
      'Mantenha entre 50 cm e 70 cm de distância lateral: espaço suficiente para o balanço dianteiro girar livre sem abrir demais o arco.',
    demoLabel: 'Simular saída colada (0,35 m)',
    demoConfig: {
      spotLength: 5.85,
      maxSteerDeg: 36,
      initialLateralGap: 0.35,
      startAlignment: 'bumper-bumper',
      steeringMode: 'static',
    },
    demoTechnique: 'classic-45',
  },
  {
    id: 'myth-always-45',
    number: '04',
    mythTitle: '“Você precisa sempre atingir exatamente 45° em qualquer vaga.”',
    verdict: 'Depende do raio de giro e da folga',
    explanation:
      'O ângulo ótimo de inflexão em S obedece à relação cos(θ*) = 1 − Δy / (2R). Com esterço maior ou distância lateral menor, o ângulo real muda. Em vagas curtas, forçar 45° com trecho reto joga a roda traseira no meio-fio cedo demais.',
    physicsTakeaway:
      'Ajuste o ângulo máximo de esterçamento e observe o ponto de contra-esterço se deslocar: carros com maior ângulo de roda completam a curva em arcos mais fechados.',
    demoLabel: 'Comparar Curva em S com esterço 42°',
    demoConfig: {
      spotLength: 5.50,
      maxSteerDeg: 42,
      initialLateralGap: 0.52,
      startAlignment: 'rear-axle-bumper',
      steeringMode: 'static',
    },
    demoTechnique: 's-curve',
  },
  {
    id: 'myth-one-shot',
    number: '05',
    mythTitle: '“Se sobra 1 metro na vaga, sempre dá para entrar de primeira.”',
    verdict: 'Impossível abaixo do limite L_min',
    explanation:
      'A geometria Ackermann impõe um comprimento mínimo exato para entrada em um único movimento: L_min = b + √(2·R·W + L_f²). Para um hatch de 4,10 m com esterço de 36°, esse limite físico é ~5,54 m — mesmo sobrando 1,00 m (vaga de 5,10 m), nenhuma manobra de 1 ré entra sem colisão.',
    physicsTakeaway:
      'Em vagas abaixo de L_min, planeje a entrada em múltiplos tempos (ré + avanço curto + ré) em vez de forçar o meio-fio.',
    demoLabel: 'Ver Multi-Manobra em vaga de 5,10 m',
    demoConfig: {
      spotLength: 5.10,
      maxSteerDeg: 36,
      initialLateralGap: 0.50,
      startAlignment: 'rear-axle-bumper',
      steeringMode: 'static',
    },
    demoTechnique: 'multi-point',
  },
];

export interface AutoControllerState {
  techniqueId: TechniqueId;
  phase: number;
  subTimer: number;
  shuffleCount: number;
  finished: boolean;
  failedReason?: string;
}

export function createAutoController(techniqueId: TechniqueId): AutoControllerState {
  return {
    techniqueId,
    phase: 0,
    subTimer: 0,
    shuffleCount: 0,
    finished: false,
  };
}

export interface ControlCommand {
  targetSteerRad: number;
  targetVelocity: number;
  gear: 'R' | 'N' | 'D';
  nextController: AutoControllerState;
  status: AutoPhaseStatus;
}

/**
 * Real closed-loop Ackermann maneuver controller.
 * Reads live car geometry & clearances and issues steering + velocity commands.
 * Never fakes positions — if the spot is too small or steer angle too shallow, the real physics show why!
 */
export function computeAutoCommand(
  car: CarState,
  controller: AutoControllerState,
  config: SimConfig,
  v: VehicleSpec = DEFAULT_VEHICLE
): ControlCommand {
  const maxRad = degToRad(config.maxSteerDeg);
  const R = getTurningRadius(v.wheelbase, maxRad);
  const clearance = evaluateClearances(car, config.spotLength, v);
  const corners = getCarCorners(car, v);
  const speedBase = 1.35 * config.playbackSpeed;
  const speedCreep = 0.85 * config.playbackSpeed;

  const targetY = PARKED_CURB_GAP + 0.04 + v.width / 2; // ~20 cm from curb
  const targetCenterX = config.spotLength / 2 - (v.wheelbase + v.frontOverhang - v.rearOverhang) / 2;

  // Stop immediately on real collision so user sees exactly what hit!
  if (clearance.anyCollision && !controller.finished) {
    const reason = clearance.frontCollision
      ? 'O balanço dianteiro tocou o carro da frente.'
      : clearance.rearCollision
      ? 'A traseira tocou o carro de trás.'
      : 'A roda traseira encostou no meio-fio.';
    return {
      targetSteerRad: car.steerRad,
      targetVelocity: 0,
      gear: 'N',
      nextController: { ...controller, finished: true, failedReason: reason },
      status: {
        techniqueId: controller.techniqueId,
        phaseIndex: controller.phase + 1,
        totalPhases: 4,
        phaseTitle: 'Manobra interrompida',
        phaseDetail: reason,
        finished: true,
        failedReason: reason,
      },
    };
  }

  if (controller.finished) {
    return {
      targetSteerRad: 0,
      targetVelocity: 0,
      gear: 'N',
      nextController: controller,
      status: {
        techniqueId: controller.techniqueId,
        phaseIndex: 4,
        totalPhases: 4,
        phaseTitle: controller.failedReason ? 'Manobra interrompida' : 'Baliza concluída',
        phaseDetail: controller.failedReason ?? 'Carro alinhado e centralizado na vaga.',
        finished: true,
        failedReason: controller.failedReason,
      },
    };
  }

  // Helper: in static steering mode, pause motion until wheel reaches target angle
  const applySteeringMode = (desiredSteer: number, desiredVel: number): { steer: number; vel: number; gear: 'R' | 'N' | 'D' } => {
    if (config.steeringMode === 'static' && Math.abs(car.steerRad - desiredSteer) > degToRad(3.5)) {
      return {
        steer: desiredSteer,
        vel: 0,
        gear: desiredVel < 0 ? 'R' : desiredVel > 0 ? 'D' : 'N',
      };
    }
    return {
      steer: desiredSteer,
      vel: desiredVel,
      gear: desiredVel < 0 ? 'R' : desiredVel > 0 ? 'D' : 'N',
    };
  };

  // --- TECHNIQUE 2: CURVA EM S CONTÍNUA (Geometria Pura) ---
  if (controller.techniqueId === 's-curve') {
    const totalPhases = 3;
    const startYEst = 1.94 + config.initialLateralGap + v.width / 2;
    const dy = Math.max(0.8, startYEst - targetY);
    const cosStar = clamp(1 - dy / (2 * R), 0.25, 0.92);
    const thetaStar = Math.acos(cosStar);
    const thetaStarDeg = Math.round(radToDeg(thetaStar));

    // Exact braking coast lead (matching 8.5 m/s^2 braking decel)
    const brakeDist = (car.velocity * car.velocity) / (2 * 8.5);
    const thetaLead = brakeDist / Math.max(1.5, R);

    // Compute exact available slack for this steering angle & spot size
    const lf = v.wheelbase + v.frontOverhang;
    const minOneShot = v.rearOverhang + Math.sqrt(2 * R * v.width + lf * lf);
    const rearMargin = clamp((config.spotLength - minOneShot) * 0.45, 0.08, 0.24);
    const totalArcDx = 2 * R * Math.sin(thetaStar);
    const idealTurnInX = v.rearOverhang + rearMargin + totalArcDx;

    if (controller.phase === 0) {
      if (
        config.startAlignment === 'rear-axle-bumper' &&
        Math.abs(car.theta) < degToRad(1) &&
        car.x > idealTurnInX + 0.08
      ) {
        const cmd = applySteeringMode(0, -speedBase);
        return {
          targetSteerRad: cmd.steer,
          targetVelocity: cmd.vel,
          gear: cmd.gear,
          nextController: controller,
          status: {
            techniqueId: 's-curve',
            phaseIndex: 1,
            totalPhases,
            phaseTitle: `Alinhando ponto de giro (R = ${R.toFixed(2).replace('.', ',')} m)`,
            phaseDetail: 'Recuo curto reto até o ponto ótimo de entrada para o ângulo de esterçamento atual.',
            finished: false,
          },
        };
      }

      const remainingArcY = R * (1 - Math.cos(Math.max(0, car.theta + thetaLead)));
      const projectedEndY = car.y - remainingArcY;

      if (car.theta + thetaLead >= thetaStar || projectedEndY <= targetY + 0.02) {
        return {
          targetSteerRad: maxRad,
          targetVelocity: 0,
          gear: 'R',
          nextController: { ...controller, phase: 1 },
          status: {
            techniqueId: 's-curve',
            phaseIndex: 2,
            totalPhases,
            phaseTitle: `Inversão no ponto de inflexão (${thetaStarDeg}°)`,
            phaseDetail: 'Contra-esterço total à esquerda sem trecho reto intermediário.',
            finished: false,
          },
        };
      }
      const cmd = applySteeringMode(-maxRad, -speedBase);
      return {
        targetSteerRad: cmd.steer,
        targetVelocity: cmd.vel,
        gear: cmd.gear,
        nextController: controller,
        status: {
          techniqueId: 's-curve',
          phaseIndex: 1,
          totalPhases,
          phaseTitle: `Entrada em arco contínuo (alvo ${thetaStarDeg}°)`,
          phaseDetail: 'Esterço total à direita em ré até atingir o ângulo geométrico de inflexão.',
          finished: false,
        },
      };
    }

    if (controller.phase === 1) {
      if (car.theta <= degToRad(1.2) + thetaLead * 0.6 || clearance.rearCarDist <= 0.12) {
        return {
          targetSteerRad: 0,
          targetVelocity: 0,
          gear: 'D',
          nextController: { ...controller, phase: 2 },
          status: {
            techniqueId: 's-curve',
            phaseIndex: 3,
            totalPhases,
            phaseTitle: 'Centralização longitudinal',
            phaseDetail: 'Avanço suave para equilibrar as folgas dianteira e traseira.',
            finished: false,
          },
        };
      }
      const cmd = applySteeringMode(maxRad, -speedBase);
      return {
        targetSteerRad: cmd.steer,
        targetVelocity: cmd.vel,
        gear: cmd.gear,
        nextController: controller,
        status: {
          techniqueId: 's-curve',
          phaseIndex: 2,
          totalPhases,
          phaseTitle: 'Contra-esterço contínuo à esquerda',
          phaseDetail: 'Encaixando a frente na vaga enquanto o eixo traseiro alinha ao meio-fio.',
          finished: false,
        },
      };
    }

    const xErr = targetCenterX - car.x;
    if (
      Math.abs(xErr) <= 0.10 ||
      (xErr > 0 && clearance.frontCarDist <= 0.20) ||
      (xErr < 0 && clearance.rearCarDist <= 0.20)
    ) {
      return {
        targetSteerRad: 0,
        targetVelocity: 0,
        gear: 'N',
        nextController: { ...controller, finished: true },
        status: {
          techniqueId: 's-curve',
          phaseIndex: 3,
          totalPhases,
          phaseTitle: 'Baliza em S concluída',
          phaseDetail: `Paralelismo de ${clearance.angleErrorDeg.toFixed(1)}° e ${Math.round(clearance.curbBodyDist * 100)} cm do meio-fio.`,
          finished: true,
        },
      };
    }
    const dir = Math.sign(xErr);
    const fineSteer = clamp(-dir * car.theta * 1.4, -maxRad * 0.4, maxRad * 0.4);
    const cmd = applySteeringMode(fineSteer, dir * speedCreep);
    return {
      targetSteerRad: cmd.steer,
      targetVelocity: cmd.vel,
      gear: cmd.gear,
      nextController: controller,
      status: {
        techniqueId: 's-curve',
        phaseIndex: 3,
        totalPhases,
        phaseTitle: 'Centralização longitudinal',
        phaseDetail: 'Ajustando o espaçamento entre o carro da frente e o de trás.',
        finished: false,
      },
    };
  }

  // --- TECHNIQUE 5: MULTI-MANOBRA (Vaga Extrema < L_min) ---
  if (controller.techniqueId === 'multi-point') {
    const totalPhases = 4;
    const brakeDist = (car.velocity * car.velocity) / (2 * 8.5);
    const thetaLead = brakeDist / Math.max(1.5, R);

    if (controller.phase === 0) {
      const entryAngle = degToRad(48);
      const projectedEndY = car.y - R * (1 - Math.cos(Math.max(0, car.theta + thetaLead)));
      if (car.theta + thetaLead >= entryAngle || projectedEndY <= targetY + 0.04) {
        return {
          targetSteerRad: maxRad,
          targetVelocity: 0,
          gear: 'R',
          nextController: { ...controller, phase: 1 },
          status: {
            techniqueId: 'multi-point',
            phaseIndex: 2,
            totalPhases,
            phaseTitle: '1ª Inversão (encoste controlado)',
            phaseDetail: 'Contra-esterço total à esquerda até o limite seguro do carro de trás.',
            finished: false,
          },
        };
      }
      const cmd = applySteeringMode(-maxRad, -speedBase);
      return {
        targetSteerRad: cmd.steer,
        targetVelocity: cmd.vel,
        gear: cmd.gear,
        nextController: controller,
        status: {
          techniqueId: 'multi-point',
          phaseIndex: 1,
          totalPhases,
          phaseTitle: 'Entrada inicial controlada',
          phaseDetail: 'Em vaga menor que L_min, priorizamos entrar a traseira antes das micro-correções.',
          finished: false,
        },
      };
    }

    if (controller.phase === 1) {
      if (car.theta <= degToRad(1.6)) {
        return {
          targetSteerRad: 0,
          targetVelocity: 0,
          gear: 'D',
          nextController: { ...controller, phase: 3 },
          status: {
            techniqueId: 'multi-point',
            phaseIndex: 4,
            totalPhases,
            phaseTitle: 'Centralização final',
            phaseDetail: 'Carro alinhado — equilibrando folgas dianteira e traseira.',
            finished: false,
          },
        };
      }
      if (clearance.rearCarDist <= 0.14 || clearance.curbTireDist <= 0.09) {
        return {
          targetSteerRad: -maxRad,
          targetVelocity: 0,
          gear: 'D',
          nextController: { ...controller, phase: 2, shuffleCount: controller.shuffleCount + 1 },
          status: {
            techniqueId: 'multi-point',
            phaseIndex: 3,
            totalPhases,
            phaseTitle: `Manobra corretiva à frente (#${controller.shuffleCount + 1})`,
            phaseDetail: 'Esterço total à direita em 1ª marcha para reduzir o ângulo e trazer o bico.',
            finished: false,
          },
        };
      }
      // If front corner is very close to front car during reverse, straighten briefly to clear it
      const safeRevSteer = clearance.frontCarDist < 0.16 ? 0 : maxRad;
      const cmd = applySteeringMode(safeRevSteer, -speedCreep * 1.1);
      return {
        targetSteerRad: cmd.steer,
        targetVelocity: cmd.vel,
        gear: cmd.gear,
        nextController: controller,
        status: {
          techniqueId: 'multi-point',
          phaseIndex: 2,
          totalPhases,
          phaseTitle: 'Contra-esterço em ré (aproximando do carro de trás)',
          phaseDetail: 'Aproveitando toda a extensão traseira antes de alternar para a frente.',
          finished: false,
        },
      };
    }

    if (controller.phase === 2) {
      const nearFront = clearance.frontCarDist <= 0.15;
      const nearCurb = clearance.curbTireDist <= 0.08;
      if (car.theta <= degToRad(1.6)) {
        return {
          targetSteerRad: 0,
          targetVelocity: 0,
          gear: 'N',
          nextController: { ...controller, phase: 3 },
          status: {
            techniqueId: 'multi-point',
            phaseIndex: 4,
            totalPhases,
            phaseTitle: 'Centralização final',
            phaseDetail: 'Paralelismo atingido; ajustando folgas.',
            finished: false,
          },
        };
      }
      if (nearFront || nearCurb || controller.shuffleCount > 6) {
        if (controller.shuffleCount > 6) {
          return {
            targetSteerRad: 0,
            targetVelocity: 0,
            gear: 'N',
            nextController: { ...controller, finished: true },
            status: {
              techniqueId: 'multi-point',
              phaseIndex: 4,
              totalPhases,
              phaseTitle: 'Ajuste concluído no limite da vaga',
              phaseDetail: `Ângulo final ${clearance.angleErrorDeg.toFixed(1)}°, ${Math.round(clearance.curbBodyDist * 100)} cm do meio-fio.`,
              finished: true,
            },
          };
        }
        return {
          targetSteerRad: maxRad,
          targetVelocity: 0,
          gear: 'R',
          nextController: { ...controller, phase: 1 },
          status: {
            techniqueId: 'multi-point',
            phaseIndex: 2,
            totalPhases,
            phaseTitle: `Nova ré com contra-esterço (#${controller.shuffleCount})`,
            phaseDetail: 'Ganhando mais alinhamento paralelo com espaço traseiro recuperado.',
            finished: false,
          },
        };
      }
      const cmd = applySteeringMode(-maxRad, speedCreep);
      return {
        targetSteerRad: cmd.steer,
        targetVelocity: cmd.vel,
        gear: cmd.gear,
        nextController: controller,
        status: {
          techniqueId: 'multi-point',
          phaseIndex: 3,
          totalPhases,
          phaseTitle: `Ajuste à frente (#${controller.shuffleCount})`,
          phaseDetail: 'Avançando com volante à direita para alinhar a dianteira na vaga.',
          finished: false,
        },
      };
    }

    const xErr = targetCenterX - car.x;
    if (
      Math.abs(xErr) <= 0.12 ||
      (xErr > 0 && clearance.frontCarDist <= 0.16) ||
      (xErr < 0 && clearance.rearCarDist <= 0.16)
    ) {
      return {
        targetSteerRad: 0,
        targetVelocity: 0,
        gear: 'N',
        nextController: { ...controller, finished: true },
        status: {
          techniqueId: 'multi-point',
          phaseIndex: 4,
          totalPhases,
          phaseTitle: 'Vaga extrema concluída',
          phaseDetail: `Estacionado em ${controller.shuffleCount + 1} tempos com ${Math.round(clearance.curbBodyDist * 100)} cm do meio-fio.`,
          finished: true,
        },
      };
    }
    const dir = Math.sign(xErr);
    const cmd = applySteeringMode(0, dir * speedCreep * 0.9);
    return {
      targetSteerRad: cmd.steer,
      targetVelocity: cmd.vel,
      gear: cmd.gear,
      nextController: controller,
      status: {
        techniqueId: 'multi-point',
        phaseIndex: 4,
        totalPhases,
        phaseTitle: 'Centralização final',
        phaseDetail: 'Equilibrando a folga entre os para-choques.',
        finished: false,
      },
    };
  }

  // --- TECHNIQUES 1, 3, 4: 3-STAGE DIAGONAL TECHNIQUES (Classic 45°, Shallow 35°, Mirror Myth) ---
  const totalPhases = 4;
  const targetEntryDeg =
    controller.techniqueId === 'shallow-35'
      ? 34
      : controller.techniqueId === 'classic-45'
      ? 35
      : 42;
  const targetEntryRad = degToRad(targetEntryDeg);
  const brakeDist = (car.velocity * car.velocity) / (2 * 8.5);
  const thetaLead = brakeDist / Math.max(1.5, R);

  if (controller.phase === 0) {
    const remainingArcY = R * (1 - Math.cos(Math.max(0, car.theta + thetaLead)));
    const projectedEndY = car.y - remainingArcY;

    if (car.theta + thetaLead >= targetEntryRad) {
      return {
        targetSteerRad: 0,
        targetVelocity: 0,
        gear: 'R',
        nextController: { ...controller, phase: 1 },
        status: {
          techniqueId: controller.techniqueId,
          phaseIndex: 2,
          totalPhases,
          phaseTitle: `Trecho reto em diagonal (${targetEntryDeg}°)`,
          phaseDetail: 'Volante alinhado (0°), recuando reto até o bico livrar o carro da frente.',
          finished: false,
        },
      };
    }
    if (controller.techniqueId !== 'mirror-myth' && projectedEndY <= targetY + 0.04) {
      return {
        targetSteerRad: maxRad,
        targetVelocity: 0,
        gear: 'R',
        nextController: { ...controller, phase: 2 },
        status: {
          techniqueId: controller.techniqueId,
          phaseIndex: 3,
          totalPhases,
          phaseTitle: 'Contra-esterço total à esquerda',
          phaseDetail: 'Arco de retorno iniciado imediatamente para evitar o meio-fio.',
          finished: false,
        },
      };
    }

    const cmd = applySteeringMode(-maxRad, -speedBase);
    return {
      targetSteerRad: cmd.steer,
      targetVelocity: cmd.vel,
      gear: cmd.gear,
      nextController: controller,
      status: {
        techniqueId: controller.techniqueId,
        phaseIndex: 1,
        totalPhases,
        phaseTitle: `Entrada em ré até ${targetEntryDeg}°`,
        phaseDetail:
          controller.techniqueId === 'mirror-myth'
            ? 'Partindo do alinhamento retrovisor-retrovisor com esterço total à direita.'
            : 'Esterço total à direita em marcha ré girando a traseira para a vaga.',
        finished: false,
      },
    };
  }

  if (controller.phase === 1) {
    const remainingArcY = R * (1 - Math.cos(Math.max(0, car.theta)));
    const projectedEndY = car.y - remainingArcY;
    const lf = v.wheelbase + v.frontOverhang;
    const xEndIfTurnNow = car.x - R * Math.sin(Math.max(0, car.theta));
    const frontClearanceMargin = config.spotLength - (xEndIfTurnNow + Math.sqrt(2 * R * v.width + lf * lf));
    const frontArcClears = frontClearanceMargin >= 0.08 || corners.fr.x <= config.spotLength - 0.18;

    const shouldCounterSteer =
      controller.techniqueId === 'mirror-myth'
        ? projectedEndY <= targetY + 0.05
        : (frontArcClears && projectedEndY <= targetY + 0.25) || projectedEndY <= targetY - 0.05;

    if (shouldCounterSteer) {
      return {
        targetSteerRad: maxRad,
        targetVelocity: 0,
        gear: 'R',
        nextController: { ...controller, phase: 2 },
        status: {
          techniqueId: controller.techniqueId,
          phaseIndex: 3,
          totalPhases,
          phaseTitle: 'Contra-esterço à esquerda',
          phaseDetail: 'Invertendo totalmente o volante para encaixar a dianteira.',
          finished: false,
        },
      };
    }

    const cmd = applySteeringMode(0, -speedBase);
    return {
      targetSteerRad: cmd.steer,
      targetVelocity: cmd.vel,
      gear: cmd.gear,
      nextController: controller,
      status: {
        techniqueId: controller.techniqueId,
        phaseIndex: 2,
        totalPhases,
        phaseTitle: `Recuo reto a ${targetEntryDeg}°`,
        phaseDetail: 'Recuando reto até o balanço dianteiro livrar a quina do carro da frente.',
        finished: false,
      },
    };
  }

  if (controller.phase === 2) {
    // Phase 3: Full left steer in reverse until parallel (theta -> 0)
    if (car.theta <= degToRad(1.2) + thetaLead * 0.5 || clearance.rearCarDist <= 0.16) {
      return {
        targetSteerRad: 0,
        targetVelocity: 0,
        gear: 'D',
        nextController: { ...controller, phase: 3 },
        status: {
          techniqueId: controller.techniqueId,
          phaseIndex: 4,
          totalPhases,
          phaseTitle: 'Ajuste final na vaga',
          phaseDetail: 'Alinhando longitudinalmente entre os dois carros.',
          finished: false,
        },
      };
    }
    const cmd = applySteeringMode(maxRad, -speedBase);
    return {
      targetSteerRad: cmd.steer,
      targetVelocity: cmd.vel,
      gear: cmd.gear,
      nextController: controller,
      status: {
        techniqueId: controller.techniqueId,
        phaseIndex: 3,
        totalPhases,
        phaseTitle: 'Contra-esterço total à esquerda',
        phaseDetail: 'Trazendo a dianteira para dentro da vaga em arco reverso.',
        finished: false,
      },
    };
  }

  // Phase 4: Center in bay
  const xErr = targetCenterX - car.x;
  if (
    Math.abs(xErr) <= 0.12 ||
    (xErr > 0 && clearance.frontCarDist <= 0.22) ||
    (xErr < 0 && clearance.rearCarDist <= 0.22)
  ) {
    return {
      targetSteerRad: 0,
      targetVelocity: 0,
      gear: 'N',
      nextController: { ...controller, finished: true },
      status: {
        techniqueId: controller.techniqueId,
        phaseIndex: 4,
        totalPhases,
        phaseTitle: 'Manobra concluída',
        phaseDetail: `Paralelismo de ${clearance.angleErrorDeg.toFixed(1)}° e ${Math.round(clearance.curbBodyDist * 100)} cm do meio-fio.`,
        finished: true,
      },
    };
  }

  const dir = Math.sign(xErr);
  const fineSteer = clamp(-dir * car.theta * 1.4, -maxRad * 0.4, maxRad * 0.4);
  const cmd = applySteeringMode(fineSteer, dir * speedCreep);
  return {
    targetSteerRad: cmd.steer,
    targetVelocity: cmd.vel,
    gear: cmd.gear,
    nextController: controller,
    status: {
      techniqueId: controller.techniqueId,
      phaseIndex: 4,
      totalPhases,
      phaseTitle: 'Centralização final',
      phaseDetail: 'Equilibrando as distâncias dianteira e traseira.',
      finished: false,
    },
  };
}
