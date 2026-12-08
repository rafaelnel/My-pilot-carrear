import React, { useMemo, useId, useEffect, useRef } from 'react';
import { MotorsportCategory, TireCompound, LiveRaceCar, Team, HelmetPattern } from '../types';
import type { LiveTrackStandingEntry } from './IsometricRaceCanvas';

interface HelmetVectorProps {
  primaryColor: string;
  secondaryColor?: string;
  accentColor?: string;
  visorColor?: string;
  pattern?: HelmetPattern;
  className?: string;
}

const HELMET_SHELL_PATH =
  'M42 150 C36 122, 46 72, 92 48 C134 26, 192 34, 218 72 C240 104, 240 150, 224 180 C216 194, 195 198, 165 202 L58 214 C44 215, 34 204, 34 190 L42 150 Z';

export const HelmetVector = React.memo(function HelmetVector({
  primaryColor,
  secondaryColor = '#1e3a8a',
  accentColor = '#ffffff',
  visorColor = '#38bdf8',
  pattern = 'classic',
  className = 'w-16 h-16',
}: HelmetVectorProps) {
  const rawUid = useId();
  const uid = rawUid.replace(/[^a-zA-Z0-9_-]/g, '');
  const clipId = `helmet-shell-clip-${uid}`;

  return (
    <svg
      viewBox="0 0 260 240"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      <defs>
        <clipPath id={clipId}>
          <path d={HELMET_SHELL_PATH} />
        </clipPath>
      </defs>

      {/* Subtle drop shadow */}
      <ellipse cx="145" cy="195" rx="72" ry="30" fill="#000000" fillOpacity="0.35" />

      {/* Top/Back Aerodynamic Spoiler */}
      <path
        d="M182 48 L224 56 C230 58, 232 66, 226 76 L210 105 C202 92, 192 68, 182 48 Z"
        fill={pattern === 'split' || pattern === 'chevron' ? secondaryColor : primaryColor}
        stroke="#0f172a"
        strokeWidth="5"
        strokeLinejoin="round"
      />

      {/* Main Helmet Shell Base */}
      <path d={HELMET_SHELL_PATH} fill={primaryColor} />

      {/* Clipped Custom Paint Pattern Layer */}
      <g clipPath={`url(#${clipId})`}>
        {pattern === 'classic' && (
          <>
            <path
              d="M84 52 C115 36, 154 36, 176 46 C148 68, 124 98, 114 134 L74 128 C74 96, 76 70, 84 52 Z"
              fill={secondaryColor}
              stroke="#0f172a"
              strokeWidth="4"
              strokeLinejoin="round"
            />
            <path
              d="M232 108 C205 118, 182 135, 162 162 C136 188, 98 196, 68 202 L148 204 C188 200, 216 192, 226 176 C235 156, 236 130, 232 108 Z"
              fill={secondaryColor}
              stroke="#0f172a"
              strokeWidth="4"
              strokeLinejoin="round"
            />
            <path
              d="M114 42 C100 66, 94 94, 92 122"
              stroke={accentColor}
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            <path
              d="M170 46 C142 70, 124 100, 116 132"
              stroke={accentColor}
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            <path
              d="M228 106 C198 118, 174 138, 152 166 C128 190, 95 196, 65 200"
              stroke={accentColor}
              strokeWidth="3.5"
              strokeLinecap="round"
            />
          </>
        )}

        {pattern === 'stripes' && (
          <>
            {/* Classic Parallel Twin Motorsport Stripes (Heritage Band) */}
            <path
              d="M28 74 C98 54, 176 62, 244 92 L244 114 C174 84, 98 76, 28 96 Z"
              fill={secondaryColor}
              stroke="#0f172a"
              strokeWidth="3.2"
            />
            <path
              d="M28 102 C98 84, 176 92, 244 122 L244 136 C176 106, 98 98, 28 116 Z"
              fill={accentColor}
              stroke="#0f172a"
              strokeWidth="2.8"
            />
            <path
              d="M28 164 C106 164, 178 154, 244 136 L244 158 C178 176, 106 186, 28 186 Z"
              fill={secondaryColor}
              stroke="#0f172a"
              strokeWidth="3.2"
            />
            {/* Top Crown Racing Spine */}
            <path
              d="M78 36 C126 24, 174 30, 212 56 L194 64 C162 44, 124 38, 86 48 Z"
              fill={accentColor}
              stroke="#0f172a"
              strokeWidth="2.5"
            />
          </>
        )}

        {pattern === 'chevron' && (
          <>
            {/* Forward-Pointing Aerodynamic V-Chevrons */}
            <polygon
              points="116,28 196,112 134,214 176,214 238,112 158,28"
              fill={secondaryColor}
              stroke="#0f172a"
              strokeWidth="4"
              strokeLinejoin="round"
            />
            <polygon
              points="76,36 150,114 90,214 118,214 178,114 104,36"
              fill={accentColor}
              stroke="#0f172a"
              strokeWidth="3.5"
              strokeLinejoin="round"
            />
            <polygon
              points="166,28 242,108 186,210 218,210 256,110 198,28"
              fill={accentColor}
              fillOpacity="0.88"
              stroke="#0f172a"
              strokeWidth="3"
            />
          </>
        )}

        {pattern === 'geometric' && (
          <>
            {/* Modern Faceted Low-Poly Aero Shards */}
            <polygon
              points="96,30 184,38 148,96 72,82"
              fill={secondaryColor}
              stroke="#0f172a"
              strokeWidth="3.5"
              strokeLinejoin="round"
            />
            <polygon
              points="184,38 244,96 182,126 148,96"
              fill={accentColor}
              stroke="#0f172a"
              strokeWidth="3.5"
              strokeLinejoin="round"
            />
            <polygon
              points="148,96 182,126 154,174 112,158"
              fill={secondaryColor}
              fillOpacity="0.9"
              stroke="#0f172a"
              strokeWidth="3.5"
              strokeLinejoin="round"
            />
            <polygon
              points="182,126 244,96 238,184 154,174"
              fill={secondaryColor}
              stroke="#0f172a"
              strokeWidth="3.5"
              strokeLinejoin="round"
            />
            <polygon
              points="154,174 238,184 188,212 96,208"
              fill={accentColor}
              stroke="#0f172a"
              strokeWidth="3.2"
              strokeLinejoin="round"
            />
            {/* Crisp Cyber Edge Highlight */}
            <polyline
              points="72,82 148,96 182,126 244,96"
              stroke="#ffffff"
              strokeOpacity="0.65"
              strokeWidth="2.4"
              fill="none"
            />
          </>
        )}

        {pattern === 'checkered' && (
          <>
            {/* Diagonal Motorsport Checkered Flag Ribbon */}
            <path
              d="M42 178 C112 162, 178 122, 236 68 L250 132 C194 180, 128 206, 50 216 Z"
              fill={secondaryColor}
              stroke="#0f172a"
              strokeWidth="4"
            />
            {/* Crisp Checkered Squares Band */}
            <g transform="rotate(-22 150 140)">
              {[0, 1, 2, 3, 4, 5, 6, 7].map((col) => (
                <React.Fragment key={col}>
                  <rect
                    x={56 + col * 24}
                    y={114}
                    width="24"
                    height="22"
                    fill={col % 2 === 0 ? accentColor : '#0f172a'}
                    stroke="#0f172a"
                    strokeWidth="2"
                  />
                  <rect
                    x={56 + col * 24}
                    y={136}
                    width="24"
                    height="22"
                    fill={col % 2 === 0 ? '#0f172a' : accentColor}
                    stroke="#0f172a"
                    strokeWidth="2"
                  />
                </React.Fragment>
              ))}
            </g>
            {/* Top Crown Secondary Sweep */}
            <path
              d="M84 34 C132 22, 182 28, 218 58 L178 70 C148 50, 114 44, 78 54 Z"
              fill={secondaryColor}
              stroke="#0f172a"
              strokeWidth="3.5"
            />
          </>
        )}

        {pattern === 'lightning' && (
          <>
            {/* Aggressive Side Lightning Bolt Slash */}
            <path
              d="M150 24 L244 24 L244 218 L128 218 L184 148 L142 142 L198 76 L154 72 Z"
              fill={secondaryColor}
              stroke="#0f172a"
              strokeWidth="4"
              strokeLinejoin="round"
            />
            <polygon
              points="116,44 176,34 144,86 184,92 124,162 156,166 94,214 134,154 98,148 148,92 114,88"
              fill={accentColor}
              stroke="#0f172a"
              strokeWidth="3.5"
              strokeLinejoin="round"
            />
          </>
        )}

        {pattern === 'split' && (
          <>
            {/* Bold High-Contrast Diagonal Two-Tone Split */}
            <polygon
              points="158,20 256,20 256,224 72,224"
              fill={secondaryColor}
              stroke="#0f172a"
              strokeWidth="4"
            />
            {/* Twin Diagonal Divider Stripes */}
            <line
              x1="158"
              y1="20"
              x2="72"
              y2="224"
              stroke={accentColor}
              strokeWidth="12"
            />
            <line
              x1="158"
              y1="20"
              x2="72"
              y2="224"
              stroke="#0f172a"
              strokeWidth="3.5"
            />
            <line
              x1="176"
              y1="20"
              x2="90"
              y2="224"
              stroke={accentColor}
              strokeWidth="4"
            />
          </>
        )}

        {pattern === 'apex' && (
          <>
            {/* Swooping Speed Arcs + Temple Star Emblem */}
            <path
              d="M52 72 C108 38, 178 44, 236 96 L236 168 C192 188, 134 202, 56 212 C122 184, 174 150, 206 108 C164 80, 110 74, 52 94 Z"
              fill={secondaryColor}
              stroke="#0f172a"
              strokeWidth="4"
              strokeLinejoin="round"
            />
            <path
              d="M64 62 C118 34, 182 40, 234 86"
              stroke={accentColor}
              strokeWidth="5"
              strokeLinecap="round"
              fill="none"
            />
            {/* Sculpted Motorsport Star on Temple */}
            <polygon
              points="186,118 193,134 210,136 197,147 201,164 186,155 171,164 175,147 162,136 179,134"
              fill={accentColor}
              stroke="#0f172a"
              strokeWidth="3.2"
              strokeLinejoin="round"
            />
            {/* Geometric Wing Accents Behind Star */}
            <polygon
              points="146,168 176,174 158,192 128,186"
              fill={accentColor}
              stroke="#0f172a"
              strokeWidth="2.8"
            />
          </>
        )}
      </g>

      {/* Crisp Outer Shell Contour Stroke */}
      <path
        d={HELMET_SHELL_PATH}
        fill="none"
        stroke="#0f172a"
        strokeWidth="6"
        strokeLinejoin="round"
      />

      {/* Chin Guard Sculpting & Air Vent */}
      <path
        d="M35 162 L78 156 C86 155, 88 164, 80 168 L36 176 Z"
        fill={primaryColor}
        stroke="#0f172a"
        strokeWidth="4.5"
        strokeLinejoin="round"
      />
      <path
        d="M38 148 L64 145 L62 154 L36 157 Z"
        fill="#1e293b"
        stroke="#0f172a"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />

      {/* Bottom Rubber Neck Trim */}
      <path
        d="M44 208 L212 188 C216 194, 210 200, 198 202 L54 218 C44 218, 40 213, 44 208 Z"
        fill="#1e293b"
        stroke="#0f172a"
        strokeWidth="5"
        strokeLinejoin="round"
      />

      {/* Visor Dark Shield & Pivot Mechanism */}
      <path
        d="M42 96 L142 98 C160 99, 168 114, 156 128 L128 156 C118 165, 102 166, 88 160 L36 144 L42 96 Z"
        fill="#090d16"
        stroke="#0f172a"
        strokeWidth="5.5"
        strokeLinejoin="round"
      />

      {/* Visor Mechanical Side Plate */}
      <path
        d="M112 98 L144 98 C160 99, 168 114, 156 128 L128 156 C120 162, 108 162, 100 156 L112 98 Z"
        fill="#334155"
        stroke="#0f172a"
        strokeWidth="4.5"
        strokeLinejoin="round"
      />
      <circle cx="144" cy="114" r="7" fill="#1e293b" stroke="#0f172a" strokeWidth="3.5" />
      <circle cx="125" cy="118" r="5" fill="#1e293b" stroke="#0f172a" strokeWidth="3" />
      <circle cx="114" cy="144" r="4.5" fill="#0f172a" />

      {/* Visor Custom Iridium Glossy Reflections */}
      <path d="M52 100 L64 100 L58 142 L46 139 Z" fill={visorColor} fillOpacity="0.72" />
      <path d="M70 100 L77 100 L71 145 L64 143 Z" fill={visorColor} fillOpacity="0.46" />
      <path d="M84 101 L89 101 L84 144 L79 143 Z" fill="#ffffff" fillOpacity="0.28" />

      {/* Helmet Crown Highlights */}
      <path
        d="M72 72 C85 58, 105 50, 122 46"
        stroke="#ffffff"
        strokeWidth="5"
        strokeLinecap="round"
        strokeOpacity="0.78"
      />
      <circle cx="195" cy="166" r="9" fill="#334155" stroke="#0f172a" strokeWidth="4" />
      <circle cx="195" cy="166" r="4" fill="#94a3b8" />
    </svg>
  );
});

interface CarVectorProps {
  category: MotorsportCategory;
  teamColor: string;
  secondaryColor?: string;
  helmetColor?: string;
  helmetSecondaryColor?: string;
  tireStripeColor?: string;
  className?: string;
}

export const CategoryCarVector = React.memo(function CategoryCarVector({
  category,
  teamColor,
  secondaryColor = '#ffffff',
  helmetColor = '#facc15',
  helmetSecondaryColor,
  tireStripeColor,
  className = 'w-full h-40'
}: CarVectorProps) {
  const uid = React.useId().replace(/:/g, '');
  const activeHelmetSec = helmetSecondaryColor || secondaryColor;

  if (category === 'kart') {
    return (
      <svg viewBox="0 0 520 230" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
        <defs>
          <linearGradient id={`kart-body-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={teamColor} />
            <stop offset="50%" stopColor={teamColor} />
            <stop offset="100%" stopColor="#090d16" stopOpacity="0.85" />
          </linearGradient>
          <linearGradient id={`kart-sheen-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.38" />
            <stop offset="50%" stopColor="#ffffff" stopOpacity="0.0" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0.35" />
          </linearGradient>
          <linearGradient id={`kart-tire-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#0f131d" />
            <stop offset="35%" stopColor="#262c3d" />
            <stop offset="65%" stopColor="#1a1f2c" />
            <stop offset="100%" stopColor="#090b10" />
          </linearGradient>
          <linearGradient id={`kart-carbon-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#1e293b" />
            <stop offset="50%" stopColor="#0f172a" />
            <stop offset="100%" stopColor="#090d16" />
          </linearGradient>
          <linearGradient id={`kart-metal-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#64748b" />
            <stop offset="50%" stopColor="#e2e8f0" />
            <stop offset="100%" stopColor="#475569" />
          </linearGradient>
        </defs>

        {/* Multi-layered soft ground shadow */}
        <ellipse cx="262" cy="115" rx="182" ry="88" fill="#000000" fillOpacity="0.35" />
        <rect x="98" y="28" width="322" height="174" rx="40" fill="#000000" fillOpacity="0.28" />

        {/* CIK-FIA Rear Protection Bumper */}
        <path
          d="M90 36 L114 36 L114 194 L90 194 C78 194, 74 182, 74 166 L74 64 C74 48, 78 36, 90 36 Z"
          fill={`url(#kart-carbon-${uid})`}
          stroke="#090d16"
          strokeWidth="3.5"
        />
        <rect x="80" y="48" width="8" height="134" rx="4" fill={teamColor} fillOpacity="0.85" />
        <rect x="82" y="102" width="5" height="26" rx="2" fill="#ef4444" />

        {/* Rear Solid Live Axle, Brake Disc & Sprocket Carrier */}
        <rect x="138" y="38" width="16" height="154" fill={`url(#kart-metal-${uid})`} stroke="#090d16" strokeWidth="2.5" />
        <rect x="131" y="96" width="6" height="34" rx="2" fill="#94a3b8" stroke="#090d16" strokeWidth="2" />
        <rect x="155" y="132" width="5" height="28" rx="1.5" fill="#facc15" stroke="#090d16" strokeWidth="1.5" />

        {/* Wide Rear Slick Tires (Top & Bottom) with Magnesium Rims */}
        <g>
          <rect x="112" y="10" width="68" height="44" rx="10" fill={`url(#kart-tire-${uid})`} stroke="#090d16" strokeWidth="3.5" />
          <rect x="120" y="15" width="52" height="8" rx="3" fill="#ffffff" fillOpacity="0.09" />
          <rect x="128" y="48" width="36" height="6" rx="2" fill={tireStripeColor || '#eab308'} stroke="#090d16" strokeWidth="1.5" />

          <rect x="112" y="176" width="68" height="44" rx="10" fill={`url(#kart-tire-${uid})`} stroke="#090d16" strokeWidth="3.5" />
          <rect x="120" y="182" width="52" height="8" rx="3" fill="#ffffff" fillOpacity="0.09" />
          <rect x="128" y="176" width="36" height="6" rx="2" fill={tireStripeColor || '#eab308'} stroke="#090d16" strokeWidth="1.5" />
        </g>

        {/* Front Steering Knuckles & Tie Rods */}
        <path d="M332 48 L302 98 M332 182 L302 132" stroke="#94a3b8" strokeWidth="4" strokeLinecap="round" />
        <path d="M318 46 L342 46 M318 184 L342 184" stroke={teamColor} strokeWidth="5" strokeLinecap="round" />

        {/* Front Slick Tires (Slightly angled & narrower) with Magnesium Rims */}
        <g>
          <rect x="302" y="18" width="56" height="36" rx="9" fill={`url(#kart-tire-${uid})`} stroke="#090d16" strokeWidth="3.5" />
          <rect x="310" y="23" width="40" height="6" rx="2.5" fill="#ffffff" fillOpacity="0.1" />
          <rect x="316" y="49" width="28" height="5" rx="2" fill={tireStripeColor || '#eab308'} stroke="#090d16" strokeWidth="1.5" />

          <rect x="302" y="176" width="56" height="36" rx="9" fill={`url(#kart-tire-${uid})`} stroke="#090d16" strokeWidth="3.5" />
          <rect x="310" y="181" width="40" height="6" rx="2.5" fill="#ffffff" fillOpacity="0.1" />
          <rect x="316" y="176" width="28" height="5" rx="2" fill={tireStripeColor || '#eab308'} stroke="#090d16" strokeWidth="1.5" />
        </g>

        {/* Chromoly Tubular Chassis Frame & Carbon Floorpan */}
        <path
          d="M114 64 L352 64 L384 86 L384 144 L352 166 L114 166 Z"
          fill={`url(#kart-carbon-${uid})`}
          stroke="#090d16"
          strokeWidth="3.5"
        />
        {/* Exposed Factory Colored Chassis Tubes */}
        <path
          d="M120 68 L346 68 L374 90 M120 162 L346 162 L374 140 M188 68 L188 162 M282 68 L282 162"
          stroke={teamColor}
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Floorpan Non-Slip Grip Panels & Sponsor Stripe */}
        <path d="M250 76 L342 76 L362 92 L250 92 Z" fill="#090d16" fillOpacity="0.7" />
        <path d="M250 154 L342 154 L362 138 L250 138 Z" fill="#090d16" fillOpacity="0.7" />
        <line x1="256" y1="115" x2="365" y2="115" stroke={secondaryColor} strokeWidth="2.5" strokeDasharray="6 4" strokeOpacity="0.5" />

        {/* Sculpted Aerodynamic Sidepods (Left & Right) */}
        <g>
          {/* Left Sidepod (Top) */}
          <path
            d="M188 18 L284 22 C298 24, 302 42, 290 58 L186 58 C176 58, 174 18, 188 18 Z"
            fill={teamColor}
            stroke="#090d16"
            strokeWidth="3.5"
          />
          <path
            d="M188 18 L284 22 C298 24, 302 42, 290 58 L186 58 C176 58, 174 18, 188 18 Z"
            fill={`url(#kart-sheen-${uid})`}
          />
          <path d="M196 26 L278 30 L272 42 L192 40 Z" fill={secondaryColor} />
          <path d="M200 47 L266 49" stroke="#090d16" strokeWidth="3" strokeLinecap="round" />

          {/* Right Sidepod (Bottom) */}
          <path
            d="M188 212 L284 208 C298 206, 302 188, 290 172 L186 172 C176 172, 174 212, 188 212 Z"
            fill={teamColor}
            stroke="#090d16"
            strokeWidth="3.5"
          />
          <path
            d="M188 212 L284 208 C298 206, 302 188, 290 172 L186 172 C176 172, 174 212, 188 212 Z"
            fill={`url(#kart-sheen-${uid})`}
          />
          <path d="M196 204 L278 200 L272 188 L192 190 Z" fill={secondaryColor} />
          <path d="M200 183 L266 181" stroke="#090d16" strokeWidth="3" strokeLinecap="round" />
        </g>

        {/* Liquid-Cooled Radiator (Left Side) & 125cc 2-Stroke Engine + Tuned Exhaust (Right Side) */}
        <g>
          {/* Aluminum Tilted Radiator on Left */}
          <rect x="208" y="54" width="38" height="14" rx="3" fill={`url(#kart-metal-${uid})`} stroke="#090d16" strokeWidth="2.5" />
          <line x1="214" y1="56" x2="214" y2="66" stroke="#1e293b" strokeWidth="1.5" />
          <line x1="220" y1="56" x2="220" y2="66" stroke="#1e293b" strokeWidth="1.5" />
          <line x1="226" y1="56" x2="226" y2="66" stroke="#1e293b" strokeWidth="1.5" />
          <line x1="232" y1="56" x2="232" y2="66" stroke="#1e293b" strokeWidth="1.5" />
          <line x1="238" y1="56" x2="238" y2="66" stroke="#1e293b" strokeWidth="1.5" />

          {/* 2-Stroke Engine Block & CNC Anodized Head on Right */}
          <rect x="190" y="132" width="54" height="36" rx="6" fill={`url(#kart-metal-${uid})`} stroke="#090d16" strokeWidth="3" />
          <rect x="200" y="138" width="26" height="24" rx="4" fill="#ef4444" stroke="#090d16" strokeWidth="2" />
          <line x1="204" y1="143" x2="222" y2="143" stroke="#fca5a5" strokeWidth="1.8" />
          <line x1="204" y1="150" x2="222" y2="150" stroke="#fca5a5" strokeWidth="1.8" />
          <line x1="204" y1="157" x2="222" y2="157" stroke="#fca5a5" strokeWidth="1.8" />
          {/* Intake Airbox */}
          <ellipse cx="256" cy="148" rx="14" ry="10" fill="#0f172a" stroke={secondaryColor} strokeWidth="2" />
          {/* Tuned Expansion Exhaust Chamber & Carbon Silencer */}
          <path
            d="M190 148 C168 152, 148 144, 134 128 L114 126 L114 82 L134 82 C148 92, 166 116, 190 138 Z"
            fill="#475569"
            stroke="#090d16"
            strokeWidth="3"
          />
          <rect x="108" y="76" width="20" height="52" rx="8" fill="#1e293b" stroke="#090d16" strokeWidth="2.5" />
        </g>

        {/* Front Aerodynamic Fairing (Spoiler) & Nassau Panel */}
        <path
          d="M360 36 C410 42, 438 72, 438 115 C438 158, 410 188, 360 194 L344 168 L374 144 L374 86 L344 62 Z"
          fill={teamColor}
          stroke="#090d16"
          strokeWidth="3.5"
        />
        <path
          d="M360 36 C410 42, 438 72, 438 115 C438 158, 410 188, 360 194 L344 168 L374 144 L374 86 L344 62 Z"
          fill={`url(#kart-sheen-${uid})`}
        />
        {/* Front Spoiler Secondary Wings & Number Plate */}
        <path d="M368 48 C398 54, 418 74, 422 96 L386 92 L362 66 Z" fill={secondaryColor} />
        <path d="M368 182 C398 176, 418 156, 422 134 L386 138 L362 164 Z" fill={secondaryColor} />

        {/* Nassau Center Fairing & Yellow Competition Number Plate */}
        <path
          d="M292 88 L388 94 C402 96, 402 134, 388 136 L292 142 C282 138, 282 92, 292 88 Z"
          fill={teamColor}
          stroke="#090d16"
          strokeWidth="3.5"
        />
        <path d="M318 98 L374 101 L374 129 L318 132 Z" fill="#facc15" stroke="#090d16" strokeWidth="2.5" />
        <path d="M336 108 L358 108 M336 115 L354 115 M336 122 L358 122" stroke="#090d16" strokeWidth="2.5" strokeLinecap="round" />

        {/* Fiberglass Racing Bucket Seat, Driver Shoulders, Steering Wheel & Helmet */}
        <path
          d="M184 74 C220 74, 248 84, 248 115 C248 146, 220 156, 184 156 C168 156, 160 140, 160 115 C160 90, 168 74, 184 74 Z"
          fill="#090d16"
          stroke="#334155"
          strokeWidth="3.5"
        />
        {/* Driver Racing Suit Torso & Arms reaching Steering Wheel */}
        <path
          d="M214 84 C242 84, 268 92, 276 98 L276 132 C268 138, 242 146, 214 146 Z"
          fill={teamColor}
          stroke="#090d16"
          strokeWidth="2.5"
        />
        <path d="M226 88 L268 98 M226 142 L268 132" stroke={secondaryColor} strokeWidth="3.5" strokeLinecap="round" />

        {/* Kart Steering Wheel & MyChron Digital Telemetry Display */}
        <circle cx="282" cy="115" r="17" stroke="#090d16" strokeWidth="6" fill="none" />
        <path d="M282 98 A17 17 0 0 1 299 115" stroke={secondaryColor} strokeWidth="3" strokeLinecap="round" />
        <rect x="275" y="107" width="12" height="16" rx="2.5" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.5" />
        {/* Driver Gloved Hands */}
        <circle cx="282" cy="98" r="5" fill={secondaryColor} stroke="#090d16" strokeWidth="2" />
        <circle cx="282" cy="132" r="5" fill={secondaryColor} stroke="#090d16" strokeWidth="2" />

        {/* Driver Helmet Top-Down View with Visor & Spoiler */}
        <circle cx="214" cy="115" r="21" fill={helmetColor} stroke="#090d16" strokeWidth="3.5" />
        <path d="M198 106 L224 106 L220 124 L198 124 Z" fill={activeHelmetSec} fillOpacity="0.7" />
        <path d="M225 99 C236 106, 236 124, 225 131" stroke="#090d16" strokeWidth="6.5" strokeLinecap="round" />
        <path d="M227 103 C234 108, 234 122, 227 127" stroke="#38bdf8" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="208" cy="109" r="4" fill="#ffffff" fillOpacity="0.55" />
      </svg>
    );
  }

  if (category === 'f3') {
    return (
      <svg viewBox="0 0 580 230" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
        <defs>
          <linearGradient id={`f3-body-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#090d16" stopOpacity="0.45" />
            <stop offset="22%" stopColor={teamColor} />
            <stop offset="50%" stopColor={teamColor} />
            <stop offset="78%" stopColor={teamColor} />
            <stop offset="100%" stopColor="#090d16" stopOpacity="0.55" />
          </linearGradient>
          <linearGradient id={`f3-highlight-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.0" />
            <stop offset="45%" stopColor="#ffffff" stopOpacity="0.28" />
            <stop offset="55%" stopColor="#ffffff" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0.0" />
          </linearGradient>
          <linearGradient id={`f3-carbon-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#1e293b" />
            <stop offset="50%" stopColor="#0f172a" />
            <stop offset="100%" stopColor="#070a10" />
          </linearGradient>
          <linearGradient id={`f3-tire-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#0d1017" />
            <stop offset="30%" stopColor="#252b3b" />
            <stop offset="70%" stopColor="#181c26" />
            <stop offset="100%" stopColor="#090b10" />
          </linearGradient>
        </defs>

        {/* Ground Effect Shadow */}
        <ellipse cx="290" cy="115" rx="235" ry="86" fill="#000000" fillOpacity="0.38" />
        <path d="M58 44 L505 44 L518 188 L58 188 Z" fill="#000000" fillOpacity="0.26" />

        {/* Dallara F3 Multi-Element Front Wing (Left) */}
        <g>
          <path
            d="M54 32 L98 38 L92 115 L98 192 L54 198 L46 172 L46 58 Z"
            fill={`url(#f3-carbon-${uid})`}
            stroke="#090d16"
            strokeWidth="3.5"
          />
          {/* Front Wing Secondary & Team Flaps */}
          <path d="M58 38 L90 42 L86 86 L54 82 Z" fill={teamColor} stroke="#090d16" strokeWidth="2.5" />
          <path d="M58 192 L90 188 L86 144 L54 148 Z" fill={teamColor} stroke="#090d16" strokeWidth="2.5" />
          <path d="M72 40 L88 42 L85 84 L70 82 Z" fill={secondaryColor} fillOpacity="0.9" />
          <path d="M72 190 L88 188 L85 146 L70 148 Z" fill={secondaryColor} fillOpacity="0.9" />
          {/* Front Wing Endplates */}
          <rect x="48" y="28" width="48" height="8" rx="3" fill={teamColor} stroke="#090d16" strokeWidth="2.5" />
          <rect x="48" y="194" width="48" height="8" rx="3" fill={teamColor} stroke="#090d16" strokeWidth="2.5" />
        </g>

        {/* Double-Wishbone Carbon Suspension & Pushrods */}
        <g stroke="#1e293b" strokeWidth="4.5" strokeLinecap="round">
          <path d="M148 48 L194 94 M174 48 L208 94 M148 182 L194 136 M174 182 L208 136" />
          <path d="M402 46 L368 88 M428 46 L390 88 M402 184 L368 142 M428 184 L390 142" />
        </g>
        <g stroke="#64748b" strokeWidth="1.8" strokeLinecap="round">
          <path d="M160 50 L200 94 M160 180 L200 136 M414 48 L378 88 M414 182 L378 142" />
        </g>

        {/* Pirelli F3 Racing Tires (Front & Rear) */}
        <g>
          {/* Front Left & Right */}
          <rect x="126" y="14" width="64" height="38" rx="10" fill={`url(#f3-tire-${uid})`} stroke="#090d16" strokeWidth="3.5" />
          <rect x="134" y="19" width="48" height="7" rx="3" fill="#ffffff" fillOpacity="0.1" />
          <line x1="136" y1="48" x2="180" y2="48" stroke={tireStripeColor || secondaryColor} strokeWidth="3" strokeLinecap="round" />

          <rect x="126" y="178" width="64" height="38" rx="10" fill={`url(#f3-tire-${uid})`} stroke="#090d16" strokeWidth="3.5" />
          <rect x="134" y="183" width="48" height="7" rx="3" fill="#ffffff" fillOpacity="0.1" />
          <line x1="136" y1="182" x2="180" y2="182" stroke={tireStripeColor || secondaryColor} strokeWidth="3" strokeLinecap="round" />

          {/* Rear Left & Right */}
          <rect x="386" y="12" width="72" height="44" rx="11" fill={`url(#f3-tire-${uid})`} stroke="#090d16" strokeWidth="3.5" />
          <rect x="396" y="18" width="52" height="8" rx="3.5" fill="#ffffff" fillOpacity="0.1" />
          <line x1="398" y1="52" x2="446" y2="52" stroke={tireStripeColor || secondaryColor} strokeWidth="3" strokeLinecap="round" />

          <rect x="386" y="174" width="72" height="44" rx="11" fill={`url(#f3-tire-${uid})`} stroke="#090d16" strokeWidth="3.5" />
          <rect x="396" y="180" width="52" height="8" rx="3.5" fill="#ffffff" fillOpacity="0.1" />
          <line x1="398" y1="178" x2="446" y2="178" stroke={tireStripeColor || secondaryColor} strokeWidth="3" strokeLinecap="round" />
        </g>

        {/* Carbon Underfloor, Bargeboards & Diffuser */}
        <path
          d="M210 46 L382 52 L390 178 L210 184 L198 152 L198 78 Z"
          fill={`url(#f3-carbon-${uid})`}
          stroke="#1e293b"
          strokeWidth="2.5"
        />
        <path d="M220 52 L286 52 M220 178 L286 178" stroke={teamColor} strokeWidth="3.5" strokeLinecap="round" />

        {/* Main Dallara F3 Sculpted Monocoque, Sidepods & Engine Cover */}
        <path
          d="M38 115 C38 99, 114 93, 200 88 L230 52 C266 44, 330 52, 380 78 L452 92 L452 138 L380 152 C330 178, 266 186, 230 178 L200 142 C114 137, 38 131, 38 115 Z"
          fill={`url(#f3-body-${uid})`}
          stroke="#090d16"
          strokeWidth="4"
          strokeLinejoin="round"
        />

        {/* Dynamic Secondary Livery Graphics on Sidepods & Nose */}
        <path
          d="M138 97 C198 93, 238 62, 304 62 C272 80, 268 96, 358 100 L358 130 C268 134, 272 150, 304 168 C238 168, 198 137, 138 133 Z"
          fill={secondaryColor}
          fillOpacity="0.92"
        />
        <path
          d="M38 115 C38 105, 62 101, 86 99 L86 131 C62 129, 38 125, 38 115 Z"
          fill={secondaryColor}
        />

        {/* Glossy Centerline Specular Reflection */}
        <path
          d="M42 115 C42 102, 116 96, 200 90 L380 82 L448 94 L448 136 L380 148 L200 140 C116 134, 42 128, 42 115 Z"
          fill={`url(#f3-highlight-${uid})`}
        />

        {/* Sidepod Radiator Inlets & Engine Cover Shark Fin */}
        <path d="M222 58 L234 54 L230 82 L218 84 Z" fill="#090d16" />
        <path d="M222 172 L234 176 L230 148 L218 146 Z" fill="#090d16" />
        <line x1="342" y1="115" x2="452" y2="115" stroke="#090d16" strokeWidth="4.5" />
        <line x1="348" y1="115" x2="446" y2="115" stroke={secondaryColor} strokeWidth="1.8" />

        {/* Cockpit Cell, Steering Wheel, Driver Helmet & Titanium Halo */}
        <rect x="238" y="90" width="76" height="50" rx="18" fill="#070a10" stroke="#1e293b" strokeWidth="3" />
        {/* Driver Shoulders & Steering Wheel */}
        <path d="M268 95 C284 95, 294 102, 294 115 C294 128, 284 135, 268 135 Z" fill={teamColor} />
        <rect x="246" y="106" width="8" height="18" rx="2" fill="#1e293b" stroke={secondaryColor} strokeWidth="1.5" />
        {/* Driver Helmet */}
        <circle cx="276" cy="115" r="15" fill={helmetColor} stroke="#090d16" strokeWidth="3" />
        <path d="M270 107 L286 107 L284 123 L270 123 Z" fill={activeHelmetSec} fillOpacity="0.65" />
        <path d="M268 104 C260 109, 260 121, 268 126" stroke="#090d16" strokeWidth="5" strokeLinecap="round" />
        <path d="M267 107 C262 111, 262 119, 267 123" stroke="#38bdf8" strokeWidth="2" strokeLinecap="round" />

        {/* Roll-hoop Airbox Intake */}
        <path d="M316 105 L344 109 L344 121 L316 125 Z" fill="#090d16" stroke={teamColor} strokeWidth="2.5" />

        {/* Titanium Halo Safety Bar */}
        <path
          d="M220 115 L252 115 M248 115 C248 88, 296 88, 306 98 M248 115 C248 142, 296 142, 306 132"
          stroke="#cbd5e1"
          strokeWidth="6"
          strokeLinecap="round"
        />
        <path
          d="M248 115 C248 90, 294 90, 304 99 M248 115 C248 140, 294 140, 304 131"
          stroke={teamColor}
          strokeWidth="2.5"
          strokeLinecap="round"
        />

        {/* Dallara F3 Rear Wing Assembly & FIA Rain Light (Right) */}
        <g>
          <path d="M456 52 L502 52 L502 178 L456 178 Z" fill={`url(#f3-carbon-${uid})`} stroke="#090d16" strokeWidth="3.5" />
          <rect x="466" y="58" width="24" height="114" rx="2" fill={secondaryColor} stroke="#090d16" strokeWidth="2.5" />
          <rect x="452" y="46" width="54" height="9" rx="3" fill={teamColor} stroke="#090d16" strokeWidth="2.5" />
          <rect x="452" y="175" width="54" height="9" rx="3" fill={teamColor} stroke="#090d16" strokeWidth="2.5" />
          <rect x="502" y="109" width="6" height="12" rx="2" fill="#ef4444" />
        </g>
      </svg>
    );
  }

  if (category === 'f2') {
    return (
      <svg viewBox="0 0 620 240" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
        <defs>
          <linearGradient id={`f2-body-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#090d16" stopOpacity="0.5" />
            <stop offset="20%" stopColor={teamColor} />
            <stop offset="50%" stopColor={teamColor} />
            <stop offset="80%" stopColor={teamColor} />
            <stop offset="100%" stopColor="#090d16" stopOpacity="0.55" />
          </linearGradient>
          <linearGradient id={`f2-sheen-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
            <stop offset="46%" stopColor="#ffffff" stopOpacity="0.32" />
            <stop offset="54%" stopColor="#ffffff" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={`f2-carbon-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#1e293b" />
            <stop offset="50%" stopColor="#0f172a" />
            <stop offset="100%" stopColor="#05070b" />
          </linearGradient>
          <linearGradient id={`f2-tire-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#0b0e14" />
            <stop offset="32%" stopColor="#262d3d" />
            <stop offset="68%" stopColor="#171b26" />
            <stop offset="100%" stopColor="#07090d" />
          </linearGradient>
        </defs>

        {/* Ground Shadow */}
        <ellipse cx="308" cy="120" rx="258" ry="94" fill="#000000" fillOpacity="0.4" />
        <path d="M44 38 L552 38 L566 202 L44 202 Z" fill="#000000" fillOpacity="0.28" />

        {/* Sculpted Multi-Element Dallara F2 Front Wing (Left) */}
        <g>
          <path
            d="M42 26 L98 34 L86 120 L98 206 L42 214 L30 120 Z"
            fill={`url(#f2-carbon-${uid})`}
            stroke="#090d16"
            strokeWidth="3.5"
          />
          {/* Multi-plane Wing Flaps in Team & Secondary Livery */}
          <path d="M48 32 L88 38 L82 86 L42 80 Z" fill={teamColor} stroke="#090d16" strokeWidth="2.5" />
          <path d="M48 208 L88 202 L82 154 L42 160 Z" fill={teamColor} stroke="#090d16" strokeWidth="2.5" />
          <path d="M64 35 L86 38 L81 84 L60 81 Z" fill={secondaryColor} />
          <path d="M64 205 L86 202 L81 156 L60 159 Z" fill={secondaryColor} />
          {/* Curved Outwash Endplates */}
          <path d="M36 22 L102 28 L98 36 L34 30 Z" fill={teamColor} stroke="#090d16" strokeWidth="2.5" />
          <path d="M36 218 L102 212 L98 204 L34 210 Z" fill={teamColor} stroke="#090d16" strokeWidth="2.5" />
        </g>

        {/* Carbon Suspension Wishbones & Pull/Push-Rods */}
        <g stroke="#1e293b" strokeWidth="5" strokeLinecap="round">
          <path d="M136 46 L192 94 M166 46 L208 94 M136 194 L192 146 M166 194 L208 146" />
          <path d="M438 44 L398 92 M468 44 L422 92 M438 196 L398 148 M468 196 L422 148" />
        </g>
        <g stroke="#64748b" strokeWidth="2" strokeLinecap="round">
          <path d="M150 48 L198 94 M150 192 L198 146 M452 46 L410 92 M452 194 L410 148" />
        </g>

        {/* 18-inch Pirelli F2 Wide Tires with Aero Rim Covers */}
        <g>
          {/* Front Tires */}
          <rect x="116" y="10" width="70" height="42" rx="11" fill={`url(#f2-tire-${uid})`} stroke="#090d16" strokeWidth="4" />
          <rect x="126" y="16" width="50" height="8" rx="3.5" fill="#ffffff" fillOpacity="0.11" />
          <line x1="128" y1="48" x2="174" y2="48" stroke={tireStripeColor || teamColor} strokeWidth="3.2" strokeLinecap="round" />

          <rect x="116" y="188" width="70" height="42" rx="11" fill={`url(#f2-tire-${uid})`} stroke="#090d16" strokeWidth="4" />
          <rect x="126" y="194" width="50" height="8" rx="3.5" fill="#ffffff" fillOpacity="0.11" />
          <line x1="128" y1="192" x2="174" y2="192" stroke={tireStripeColor || teamColor} strokeWidth="3.2" strokeLinecap="round" />

          {/* Rear Tires */}
          <rect x="422" y="8" width="80" height="48" rx="12" fill={`url(#f2-tire-${uid})`} stroke="#090d16" strokeWidth="4" />
          <rect x="434" y="14" width="56" height="9" rx="4" fill="#ffffff" fillOpacity="0.11" />
          <line x1="436" y1="52" x2="488" y2="52" stroke={tireStripeColor || teamColor} strokeWidth="3.2" strokeLinecap="round" />

          <rect x="422" y="184" width="80" height="48" rx="12" fill={`url(#f2-tire-${uid})`} stroke="#090d16" strokeWidth="4" />
          <rect x="434" y="190" width="56" height="9" rx="4" fill="#ffffff" fillOpacity="0.11" />
          <line x1="436" y1="188" x2="488" y2="188" stroke={tireStripeColor || teamColor} strokeWidth="3.2" strokeLinecap="round" />
        </g>

        {/* Ground-Effect Carbon Floor, Venturi Tunnels & Side Strakes */}
        <path
          d="M214 38 L416 46 L428 194 L214 202 L200 162 L200 78 Z"
          fill={`url(#f2-carbon-${uid})`}
          stroke="#334155"
          strokeWidth="2.5"
        />
        <path d="M224 46 L310 46 L302 194 L224 194 Z" fill={teamColor} fillOpacity="0.35" />
        <line x1="226" y1="45" x2="395" y2="51" stroke={secondaryColor} strokeWidth="2.5" strokeOpacity="0.7" />
        <line x1="226" y1="195" x2="395" y2="189" stroke={secondaryColor} strokeWidth="2.5" strokeOpacity="0.7" />

        {/* Dallara F2 Aerodynamic Monocoque & Coke-Bottle Sidepods */}
        <path
          d="M24 120 C24 102, 112 96, 210 90 L238 48 C288 40, 360 50, 412 82 L496 98 L496 142 L412 158 C360 190, 288 200, 238 192 L210 150 C112 144, 24 138, 24 120 Z"
          fill={`url(#f2-body-${uid})`}
          stroke="#090d16"
          strokeWidth="4.5"
          strokeLinejoin="round"
        />

        {/* Nose Tip & Sidepod Sweeping Secondary Livery Accents (Using Team Secondary Color) */}
        <path d="M24 120 C24 107, 54 102, 82 100 L82 140 C54 138, 24 133, 24 120 Z" fill={secondaryColor} />
        <path d="M250 54 L378 72 L412 96 L326 78 Z" fill={secondaryColor} fillOpacity="0.92" />
        <path d="M250 186 L378 168 L412 144 L326 162 Z" fill={secondaryColor} fillOpacity="0.92" />
        <rect x="132" y="106" width="20" height="28" rx="4" fill={secondaryColor} stroke="#090d16" strokeWidth="2.5" />

        {/* Centerline Specular Highlight */}
        <path
          d="M28 120 C28 106, 112 100, 210 94 L410 86 L492 100 L492 140 L410 154 L210 146 C112 140, 28 134, 28 120 Z"
          fill={`url(#f2-sheen-${uid})`}
        />

        {/* Sidepod Radiator Ducts & Cooling Louvers (Gills) */}
        <path d="M230 56 L244 50 L238 84 L224 86 Z" fill="#090d16" />
        <path d="M230 184 L244 190 L238 156 L224 154 Z" fill="#090d16" />
        <g stroke="#090d16" strokeWidth="3.5" strokeLinecap="round">
          <path d="M282 72 L276 84 M296 74 L290 86 M310 76 L304 88 M324 78 L318 90" />
          <path d="M282 168 L276 156 M296 166 L290 154 M310 164 L304 152 M324 162 L318 150" />
        </g>

        {/* Engine Cover Spine & Shark Fin */}
        <line x1="348" y1="120" x2="496" y2="120" stroke="#090d16" strokeWidth="5" />
        <line x1="354" y1="120" x2="490" y2="120" stroke={secondaryColor} strokeWidth="2" />

        {/* Cockpit Opening, Driver, Steering Wheel, Airbox & Titanium Halo */}
        <rect x="248" y="93" width="82" height="54" rx="20" fill="#070a10" stroke="#1e293b" strokeWidth="3.5" />
        <path d="M280 98 C298 98, 308 106, 308 120 C308 134, 298 142, 280 142 Z" fill={teamColor} />
        <rect x="256" y="110" width="9" height="20" rx="2.5" fill="#1e293b" stroke="#38bdf8" strokeWidth="1.5" />
        <circle cx="290" cy="120" r="16" fill={helmetColor} stroke="#090d16" strokeWidth="3.5" />
        <path d="M284 111 L301 111 L299 129 L284 129 Z" fill={activeHelmetSec} fillOpacity="0.65" />
        <path d="M281 108 C272 113, 272 127, 281 132" stroke="#090d16" strokeWidth="5.5" strokeLinecap="round" />
        <path d="M280 111 C274 115, 274 125, 280 129" stroke="#38bdf8" strokeWidth="2.2" strokeLinecap="round" />

        {/* Roll-Hoop Airbox & T-Cam */}
        <path d="M332 108 L364 113 L364 127 L332 132 Z" fill="#090d16" stroke={teamColor} strokeWidth="2.5" />
        <rect x="336" y="106" width="5" height="28" rx="2" fill="#facc15" stroke="#090d16" strokeWidth="1.5" />

        {/* Halo Protection with Aero Fairing */}
        <path
          d="M226 120 L262 120 M258 120 C258 88, 312 88, 324 100 M258 120 C258 152, 312 152, 324 140"
          stroke="#1e293b"
          strokeWidth="7.5"
          strokeLinecap="round"
        />
        <path
          d="M258 120 C258 90, 310 90, 322 101 M258 120 C258 150, 310 150, 322 139"
          stroke={teamColor}
          strokeWidth="3"
          strokeLinecap="round"
        />

        {/* Dallara F2 Rear Wing Assembly with DRS Pod & Rain Light (Right) */}
        <g>
          <path
            d="M500 46 L552 40 L552 200 L500 194 Z"
            fill={`url(#f2-carbon-${uid})`}
            stroke="#090d16"
            strokeWidth="4"
          />
          <rect x="514" y="48" width="24" height="144" rx="3" fill={secondaryColor} stroke="#090d16" strokeWidth="2.5" />
          <path d="M496 40 L558 40 M496 200 L558 200" stroke={teamColor} strokeWidth="5" strokeLinecap="round" />
          {/* Swan-Neck DRS Pylon & Tail Light */}
          <rect x="488" y="116" width="32" height="8" rx="3" fill="#090d16" stroke={secondaryColor} strokeWidth="1.5" />
          <rect x="552" y="113" width="7" height="14" rx="2.5" fill="#ef4444" />
        </g>
      </svg>
    );
  }

  // F1 Flagship Car (Full length, aggressive multi-plane aero, Venturi ground-effect floor, shark fin, DRS)
  return (
    <svg viewBox="0 0 660 250" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
      <defs>
        <linearGradient id={`f1-body-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#05070c" stopOpacity="0.55" />
          <stop offset="18%" stopColor={teamColor} />
          <stop offset="50%" stopColor={teamColor} />
          <stop offset="82%" stopColor={teamColor} />
          <stop offset="100%" stopColor="#05070c" stopOpacity="0.6" />
        </linearGradient>
        <linearGradient id={`f1-sheen-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="46%" stopColor="#ffffff" stopOpacity="0.36" />
          <stop offset="54%" stopColor="#ffffff" stopOpacity="0.36" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`f1-carbon-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#1e293b" />
          <stop offset="50%" stopColor="#0f172a" />
          <stop offset="100%" stopColor="#06080e" />
        </linearGradient>
        <linearGradient id={`f1-tire-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#090b10" />
          <stop offset="30%" stopColor="#272e3f" />
          <stop offset="70%" stopColor="#161a24" />
          <stop offset="100%" stopColor="#07080c" />
        </linearGradient>
      </defs>

      {/* Deep Ground-Effect Shadow */}
      <ellipse cx="328" cy="125" rx="285" ry="102" fill="#000000" fillOpacity="0.45" />
      <path d="M38 32 L596 32 L612 218 L38 218 Z" fill="#000000" fillOpacity="0.3" />

      {/* Multi-Element Sculpted F1 Carbon Front Wing (Left) */}
      <g>
        <path
          d="M34 18 L102 28 L86 125 L102 222 L34 232 L18 125 Z"
          fill={`url(#f1-carbon-${uid})`}
          stroke="#090d16"
          strokeWidth="4"
        />
        {/* 4-Plane Front Wing Cascade Elements */}
        <path d="M42 25 L92 32 L84 88 L36 82 Z" fill={teamColor} stroke="#090d16" strokeWidth="2.5" />
        <path d="M42 225 L92 218 L84 162 L36 168 Z" fill={teamColor} stroke="#090d16" strokeWidth="2.5" />
        <path d="M62 28 L90 32 L83 86 L56 83 Z" fill={secondaryColor} />
        <path d="M62 222 L90 218 L83 164 L56 167 Z" fill={secondaryColor} />
        {/* Carbon Slot Gap Separator Strakes */}
        <path
          d="M52 26 L46 84 M70 29 L64 86 M52 224 L46 166 M70 221 L64 164"
          stroke="#090d16"
          strokeWidth="2.5"
        />
        {/* Sculpted Outwash Endplates */}
        <path d="M26 14 L106 22 L102 30 L24 22 Z" fill={teamColor} stroke="#090d16" strokeWidth="2.5" />
        <path d="M26 236 L106 228 L102 220 L24 228 Z" fill={teamColor} stroke="#090d16" strokeWidth="2.5" />
      </g>

      {/* Aero-Profiled Carbon Suspension Wishbones, Pull-Rods & Track Rods */}
      <g stroke="#1e293b" strokeWidth="5.5" strokeLinecap="round">
        <path d="M138 48 L200 100 M172 48 L218 100 M138 202 L200 150 M172 202 L218 150" />
        <path d="M472 46 L426 98 M504 46 L452 98 M472 204 L426 152 M504 204 L452 152" />
      </g>
      <g stroke="#64748b" strokeWidth="2" strokeLinecap="round">
        <path d="M154 50 L208 100 M154 200 L208 150 M488 48 L438 98 M488 202 L438 152" />
      </g>

      {/* 18-Inch Pirelli F1 Tires with Aero Wheel Covers & Over-Tire Wake Winglets */}
      <g>
        {/* Front Left Tire & Aero Deflector */}
        <rect x="116" y="8" width="78" height="46" rx="12" fill={`url(#f1-tire-${uid})`} stroke="#090d16" strokeWidth="4" />
        <rect x="128" y="14" width="54" height="9" rx="4" fill="#ffffff" fillOpacity="0.12" />
        <line x1="128" y1="50" x2="182" y2="50" stroke={tireStripeColor || '#ef4444'} strokeWidth="3.2" strokeLinecap="round" />
        <path d="M178 44 L198 52 L192 62 L172 54 Z" fill="#090d16" stroke={teamColor} strokeWidth="1.8" />

        {/* Front Right Tire & Aero Deflector */}
        <rect x="116" y="196" width="78" height="46" rx="12" fill={`url(#f1-tire-${uid})`} stroke="#090d16" strokeWidth="4" />
        <rect x="128" y="202" width="54" height="9" rx="4" fill="#ffffff" fillOpacity="0.12" />
        <line x1="128" y1="200" x2="182" y2="200" stroke={tireStripeColor || '#ef4444'} strokeWidth="3.2" strokeLinecap="round" />
        <path d="M178 206 L198 198 L192 188 L172 196 Z" fill="#090d16" stroke={teamColor} strokeWidth="1.8" />

        {/* Rear Left Tire */}
        <rect x="454" y="6" width="88" height="52" rx="13" fill={`url(#f1-tire-${uid})`} stroke="#090d16" strokeWidth="4" />
        <rect x="468" y="13" width="60" height="10" rx="4.5" fill="#ffffff" fillOpacity="0.12" />
        <line x1="468" y1="54" x2="528" y2="54" stroke={tireStripeColor || '#ef4444'} strokeWidth="3.2" strokeLinecap="round" />

        {/* Rear Right Tire */}
        <rect x="454" y="192" width="88" height="52" rx="13" fill={`url(#f1-tire-${uid})`} stroke="#090d16" strokeWidth="4" />
        <rect x="468" y="199" width="60" height="10" rx="4.5" fill="#ffffff" fillOpacity="0.12" />
        <line x1="468" y1="196" x2="528" y2="196" stroke={tireStripeColor || '#ef4444'} strokeWidth="3.2" strokeLinecap="round" />
      </g>

      {/* Massive Ground-Effect Carbon Floor, Venturi Inlets & Edge Wing Slots */}
      <path
        d="M226 32 L446 40 L460 210 L226 218 L210 172 L210 78 Z"
        fill={`url(#f1-carbon-${uid})`}
        stroke="#1e293b"
        strokeWidth="3"
      />
      <path d="M234 40 L306 40 L296 210 L234 210 Z" fill={teamColor} fillOpacity="0.55" />
      {/* Carbon Floor Edge Wing & Metal Floor Stays */}
      <path d="M242 36 L432 43 M242 214 L432 207" stroke={secondaryColor} strokeWidth="2.5" strokeDasharray="18 6" />
      <line x1="398" y1="44" x2="386" y2="70" stroke="#94a3b8" strokeWidth="2" />
      <line x1="398" y1="206" x2="386" y2="180" stroke="#94a3b8" strokeWidth="2" />

      {/* Sculpted F1 Monocoque, Downwash Sidepods & Tapered Coke-Bottle Engine Cover */}
      <path
        d="M20 125 C20 107, 118 101, 226 95 L258 44 C316 36, 392 48, 446 86 L540 104 L540 146 L446 164 C392 202, 316 214, 258 206 L226 155 C118 149, 20 143, 20 125 Z"
        fill={`url(#f1-body-${uid})`}
        stroke="#090d16"
        strokeWidth="4.5"
        strokeLinejoin="round"
      />

      {/* Factory Livery Graphics: Nose Cone Stripes, Sidepod Sweeps & Engine Cover Chevrons */}
      <path d="M20 125 C20 113, 52 108, 84 106 L84 144 C52 142, 20 137, 20 125 Z" fill={secondaryColor} />
      <path d="M268 52 L404 68 L446 98 L352 78 Z" fill={secondaryColor} fillOpacity="0.92" />
      <path d="M268 198 L404 182 L446 152 L352 172 Z" fill={secondaryColor} fillOpacity="0.92" />
      <path d="M362 96 L464 82 L446 114 Z" fill={secondaryColor} />
      <path d="M362 154 L464 168 L446 136 Z" fill={secondaryColor} />

      {/* Glossy Metallic Centerline Highlight */}
      <path
        d="M24 125 C24 110, 120 104, 226 98 L442 88 L536 106 L536 144 L442 162 L226 152 C120 146, 24 140, 24 125 Z"
        fill={`url(#f1-sheen-${uid})`}
      />

      {/* Nose Cone Racing Stripes, Pitot Tube & Competition Number Badge */}
      <line x1="10" y1="125" x2="24" y2="125" stroke="#94a3b8" strokeWidth="2.5" strokeLinecap="round" />
      <rect x="184" y="97" width="8" height="56" fill={secondaryColor} />
      <rect x="114" y="110" width="24" height="30" rx="5" fill="#facc15" stroke="#090d16" strokeWidth="2.5" />
      <path d="M122 118 L130 118 L126 132" stroke="#090d16" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />

      {/* Deep Sidepod Undercut Inlets & Cooling Gills */}
      <path d="M248 52 L264 46 L256 84 L240 86 Z" fill="#090d16" />
      <path d="M248 198 L264 204 L256 166 L240 164 Z" fill="#090d16" />
      <g stroke="#090d16" strokeWidth="3.8" strokeLinecap="round">
        <path d="M300 72 L294 85 M314 74 L308 87 M328 76 L322 89 M342 78 L336 91" />
        <path d="M300 178 L294 165 M314 176 L308 163 M328 174 L322 161 M342 172 L336 159" />
      </g>

      {/* Engine Cover Carbon Spine & Shark Fin */}
      <line x1="354" y1="125" x2="540" y2="125" stroke="#090d16" strokeWidth="5.5" />
      <line x1="360" y1="125" x2="534" y2="125" stroke={secondaryColor} strokeWidth="2" />

      {/* Cockpit Cell, Driver Suit, F1 Telemetry Wheel, Helmet, Airbox & Titanium Halo */}
      <rect x="264" y="96" width="88" height="58" rx="22" fill="#06080e" stroke="#1e293b" strokeWidth="3.5" />
      {/* Driver Shoulders & Gloved Hands on F1 Wheel */}
      <path d="M298 102 C318 102, 328 110, 328 125 C328 140, 318 148, 298 148 Z" fill={teamColor} />
      <rect x="274" y="114" width="10" height="22" rx="3" fill="#1e293b" stroke="#e6ff55" strokeWidth="1.5" />
      <circle cx="279" cy="113" r="3.5" fill={secondaryColor} />
      <circle cx="279" cy="137" r="3.5" fill={secondaryColor} />

      {/* Driver Helmet with Iridescent Visor */}
      <circle cx="308" cy="125" r="17" fill={helmetColor} stroke="#090d16" strokeWidth="3.5" />
      <path d="M301 115 L320 115 L318 135 L301 135 Z" fill={activeHelmetSec} fillOpacity="0.65" />
      <path d="M298 112 C288 118, 288 132, 298 138" stroke="#090d16" strokeWidth="6" strokeLinecap="round" />
      <path d="M297 115 C290 120, 290 130, 297 135" stroke="#38bdf8" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="314" cy="119" r="3.5" fill="#ffffff" fillOpacity="0.6" />

      {/* Roll-Hoop Airbox Intake & Fluorescent Yellow T-Cam */}
      <path d="M352 112 L388 117 L388 133 L352 138 Z" fill="#090d16" stroke={teamColor} strokeWidth="2.5" />
      <rect x="358" y="109" width="6" height="32" rx="2.5" fill="#e6ff55" stroke="#090d16" strokeWidth="1.5" />

      {/* Titanium Halo with Sculpted Team Aero Fairing */}
      <path
        d="M240 125 L278 125 M274 125 C274 91, 330 91, 342 104 M274 125 C274 159, 330 159, 342 146"
        stroke="#1e293b"
        strokeWidth="8"
        strokeLinecap="round"
      />
      <path
        d="M274 125 C274 93, 328 93, 340 105 M274 125 C274 157, 328 157, 340 145"
        stroke={teamColor}
        strokeWidth="3.5"
        strokeLinecap="round"
      />

      {/* Dual-Plane DRS Rear Wing, Swan-Neck Pylon & FIA ERS Tail Light (Right) */}
      <g>
        <path
          d="M542 40 L602 34 L602 216 L542 210 Z"
          fill={`url(#f1-carbon-${uid})`}
          stroke="#090d16"
          strokeWidth="4.5"
        />
        {/* Main Plane & DRS Flap */}
        <rect x="556" y="44" width="28" height="162" rx="3" fill="#090d16" stroke="#1e293b" strokeWidth="2" />
        <rect x="562" y="48" width="16" height="154" rx="2" fill={secondaryColor} fillOpacity="0.9" />
        {/* Endplates */}
        <path d="M538 34 L608 34 M538 216 L608 216" stroke={teamColor} strokeWidth="6" strokeLinecap="round" />
        {/* Swan-Neck Central Pylon, Exhaust Pipe & Red Rain Light */}
        <rect x="528" y="120" width="38" height="10" rx="3" fill="#090d16" stroke={secondaryColor} strokeWidth="1.5" />
        <circle cx="540" cy="125" r="4" fill="#475569" stroke="#090d16" strokeWidth="1.5" />
        <rect x="602" y="117" width="8" height="16" rx="3" fill="#ef4444" />
        <rect x="604" y="120" width="4" height="10" rx="1.5" fill="#fca5a5" />
      </g>
    </svg>
  );
});

interface TrackMapVectorProps {
  trackId?: string;
  svgPath: string;
  accentColor?: string;
  isRacing?: boolean;
  playerColor?: string;
  className?: string;
  showDirectionArrow?: boolean;
  racePositions?: LiveRaceCar[];
  lapProgress?: number; // 0.0 to 1.0 representing P1's progress through the current lap
  teams?: Team[];
  currentLap?: number;
  totalLaps?: number;
  preferredDriverName?: string;
  onLiveTrackStandings?: (entries: LiveTrackStandingEntry[]) => void;
}

interface SampledTrackPoint {
  x: number;
  y: number;
  tx: number;
  ty: number;
  nx: number;
  ny: number;
}

const GPS_START_ORIENTATION_DEG: Record<string, number> = {
  lonato: 180,
  campina: -90,
  genk: 90,
  lemans: -145,
  portimao: 25,
  bahrain: 90,
  jeddah: -90,
  imola: 180,
  monaco: -135,
  canada: 145,
  redbullring: -45,
  austria: -45,
  silverstone: 180,
  spa: 90,
  monza: -90,
  interlagos: 135,
  abudhabi: 0,
};

function resolveGpsStartAngleDeg(trackId: string | undefined, svgPath: string): number {
  const id = (trackId || '').toLowerCase();
  for (const key of Object.keys(GPS_START_ORIENTATION_DEG)) {
    if (id.includes(key)) return GPS_START_ORIENTATION_DEG[key];
  }
  // Deterministic varied fallback from svgPath when trackId is omitted
  let h = 2166136261;
  for (let i = 0; i < svgPath.length; i++) {
    h ^= svgPath.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const presets = [180, -90, 90, -135, 135, -45, 0];
  return presets[(h >>> 0) % presets.length];
}

export const TrackMapVector = React.memo(function TrackMapVector({
  trackId,
  svgPath,
  accentColor = '#e6ff55',
  isRacing = false,
  playerColor = '#e6ff55',
  className = 'w-full h-36',
  showDirectionArrow = true,
  racePositions = [],
  lapProgress = 0,
  teams = [],
  preferredDriverName,
  onLiveTrackStandings,
}: TrackMapVectorProps) {
  const rawUid = useId();
  const uid = rawUid.replace(/[^a-zA-Z0-9_-]/g, '');

  const teamColorMap = useMemo(() => {
    const map = new Map<string, string>();
    for (let i = 0; i < teams.length; i++) {
      map.set(teams[i].id, teams[i].color);
    }
    return map;
  }, [teams]);

  const sampledPoints = useMemo<SampledTrackPoint[]>(() => {
    if (!svgPath) return [];

    // 1. Primary synchronous browser SVG path measurement
    if (typeof document !== 'undefined') {
      try {
        const tempPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        tempPath.setAttribute('d', svgPath);
        const totalLen = tempPath.getTotalLength();
        if (totalLen && totalLen > 0) {
          const N = 360;
          const pts: SampledTrackPoint[] = [];
          const delta = Math.max(0.5, totalLen / 720);

          for (let i = 0; i < N; i++) {
            const len = (i / N) * totalLen;
            const p = tempPath.getPointAtLength(len);
            const pPrev = tempPath.getPointAtLength((len - delta + totalLen) % totalLen);
            const pNext = tempPath.getPointAtLength((len + delta) % totalLen);
            const dx = pNext.x - pPrev.x;
            const dy = pNext.y - pPrev.y;
            const mag = Math.hypot(dx, dy) || 1;
            const tx = dx / mag;
            const ty = dy / mag;
            const nx = -ty;
            const ny = tx;
            pts.push({ x: p.x, y: p.y, tx, ty, nx, ny });
          }
          if (pts.length > 0) return pts;
        }
      } catch {
        // Fallback below
      }
    }

    // 2. Fallback pure-JS coordinate extractor so sampledPoints is never empty
    const nums = (svgPath.match(/-?\d+(\.\d+)?/g) || []).map(Number);
    const rawVertices: { x: number; y: number }[] = [];
    for (let i = 0; i + 1 < nums.length; i += 2) {
      rawVertices.push({ x: nums[i], y: nums[i + 1] });
    }
    if (rawVertices.length < 2) {
      return [{ x: 55, y: 135, tx: 1, ty: 0, nx: 0, ny: 1 }];
    }
    const N = 360;
    const pts: SampledTrackPoint[] = [];
    for (let i = 0; i < N; i++) {
      const f = (i / N) * rawVertices.length;
      const idx0 = Math.floor(f) % rawVertices.length;
      const idx1 = (idx0 + 1) % rawVertices.length;
      const t = f - Math.floor(f);
      const x = rawVertices[idx0].x + (rawVertices[idx1].x - rawVertices[idx0].x) * t;
      const y = rawVertices[idx0].y + (rawVertices[idx1].y - rawVertices[idx0].y) * t;
      const dx = rawVertices[idx1].x - rawVertices[idx0].x;
      const dy = rawVertices[idx1].y - rawVertices[idx0].y;
      const mag = Math.hypot(dx, dy) || 1;
      const tx = dx / mag;
      const ty = dy / mag;
      pts.push({ x, y, tx, ty, nx: -ty, ny: tx });
    }
    return pts;
  }, [svgPath]);

  const getPointAtNormalized = (fraction: number): SampledTrackPoint => {
    if (sampledPoints.length === 0) {
      return { x: 55, y: 135, tx: 1, ty: 0, nx: 0, ny: 1 };
    }
    const norm = ((fraction % 1) + 1) % 1;
    const exactIdx = norm * sampledPoints.length;
    const idx0 = Math.floor(exactIdx) % sampledPoints.length;
    const idx1 = (idx0 + 1) % sampledPoints.length;
    const t = exactIdx - Math.floor(exactIdx);
    const p0 = sampledPoints[idx0];
    const p1 = sampledPoints[idx1];
    return {
      x: p0.x + (p1.x - p0.x) * t,
      y: p0.y + (p1.y - p0.y) * t,
      tx: p0.tx + (p1.tx - p0.tx) * t,
      ty: p0.ty + (p1.ty - p0.ty) * t,
      nx: p0.nx + (p1.nx - p0.nx) * t,
      ny: p0.ny + (p1.ny - p0.ny) * t,
    };
  };

  // Pick a clean, locally straight start/finish point on the circuit's assigned compass side
  // (top, right, left, diagonals, or bottom) so every track has a distinct start/finish position.
  const startFinishFraction = useMemo(() => {
    const N = sampledPoints.length;
    if (N < 16) return 0;
    const angleDeg = resolveGpsStartAngleDeg(trackId, svgPath);
    if (angleDeg === 0) return 0.06;

    // Reference bottom vector (0, +1) rotated clockwise by angleDeg
    const rad = (angleDeg * Math.PI) / 180;
    const dirX = -Math.sin(rad);
    const dirY = Math.cos(rad);

    let minX = Infinity,
      maxX = -Infinity,
      minY = Infinity,
      maxY = -Infinity;
    for (let i = 0; i < N; i++) {
      const p = sampledPoints[i];
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    const midX = (minX + maxX) * 0.5;
    const midY = (minY + maxY) * 0.5;
    const rx = Math.max(10, (maxX - minX) * 0.5);
    const ry = Math.max(10, (maxY - minY) * 0.5);

    let bestIdx = 0;
    let bestScore = -Infinity;
    for (let i = 0; i < N; i++) {
      const p = sampledPoints[i];
      const pPrev = sampledPoints[(i - 10 + N) % N];
      const pNext = sampledPoints[(i + 10) % N];
      const px = (p.x - midX) / rx;
      const py = (p.y - midY) / ry;
      const sideScore = px * dirX + py * dirY;
      const bend = 1 - Math.max(-1, Math.min(1, pPrev.tx * pNext.tx + pPrev.ty * pNext.ty));
      const score = sideScore - bend * 1.85;
      if (score > bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }
    return bestIdx / N;
  }, [sampledPoints, trackId, svgPath]);

  const startFinishPoint = getPointAtNormalized(startFinishFraction);

  // Smooth S-curve for position/overtake transitions inside the lap window [0.12, 0.84]
  const rawPhase = Math.max(0, Math.min(1, (lapProgress - 0.12) / 0.72));
  const smoothOvertakePhase = rawPhase * rawPhase * (3 - 2 * rawPhase);

  // Compute live positions and coordinates for all 20 cars when racePositions are available
  const hasTelemetryCars = (isRacing || racePositions.length > 0) && racePositions.length > 0 && sampledPoints.length > 0;

  type ComputedCarMarker = {
    car: LiveRaceCar;
    teamColor: string;
    currentOffset: number;
    livePos: number;
    x: number;
    y: number;
    tx: number;
    ty: number;
    nx: number;
    ny: number;
    isActivelyOvertaking: boolean;
    overtakeGlowIntensity: number;
  };

  let markers: ComputedCarMarker[] = [];

  const lastGpsOrderKeyRef = useRef<string>('');
  const lastGpsEmitTimeRef = useRef<number>(0);
  const pendingLiveEntriesRef = useRef<LiveTrackStandingEntry[] | null>(null);
  const onLiveTrackStandingsRef = useRef(onLiveTrackStandings);
  onLiveTrackStandingsRef.current = onLiveTrackStandings;

  if (hasTelemetryCars) {
    const parseGapToSeconds = (gapStr?: string): number | null => {
      if (!gapStr) return null;
      const upper = gapStr.trim().toUpperCase();
      if (upper === 'LÍDER' || upper === 'LIDER') return 0;
      const match = upper.match(/\+?(\d+(?:\.\d+)?)S/);
      if (!match) return null;
      const parsed = parseFloat(match[1]);
      return Number.isFinite(parsed) ? parsed : null;
    };

    const refLapSec =
      racePositions.find((c) => typeof c.referenceLapSeconds === 'number' && c.referenceLapSeconds > 15)
        ?.referenceLapSeconds || 80;

    let activeCumulativeMin = Infinity;
    for (let i = 0; i < racePositions.length; i++) {
      const c = racePositions[i];
      if (!c.dnf && typeof c.cumulativeTime === 'number' && c.cumulativeTime < activeCumulativeMin) {
        activeCumulativeMin = c.cumulativeTime;
      }
    }
    if (!Number.isFinite(activeCumulativeMin)) activeCumulativeMin = 0;

    const resolveCarGapsSec = (car: LiveRaceCar) => {
      const parsedGap = parseGapToSeconds(car.gap);
      const endGap =
        typeof car.gapSeconds === 'number' && Number.isFinite(car.gapSeconds)
          ? Math.max(0, car.gapSeconds)
          : parsedGap !== null
          ? parsedGap
          : Math.max(0, (car.cumulativeTime ?? 0) - activeCumulativeMin);

      const startGap =
        typeof car.prevGapSeconds === 'number' && Number.isFinite(car.prevGapSeconds)
          ? Math.max(0, car.prevGapSeconds)
          : endGap;

      return { startGap, endGap };
    };

    const hasContinuousPhysics = racePositions.some(
      (c) => typeof c.totalProgress === 'number' && Number.isFinite(c.totalProgress)
    );

    if (hasContinuousPhysics) {
      const sortedContinuous = [...racePositions].sort((a, b) => {
        if (Boolean(a.dnf) !== Boolean(b.dnf)) return a.dnf ? 1 : -1;
        return a.pos - b.pos;
      });
      const leaderProg = sortedContinuous.find((c) => !c.dnf)?.totalProgress ?? 0;

      markers = sortedContinuous.map((car) => {
        const teamColor = teamColorMap.get(car.teamId) || (car.isPlayer ? playerColor : '#38bdf8');
        const prog = car.totalProgress ?? 0;
        const currentOffset = Math.max(0, leaderProg - prog);
        const isActivelyOvertaking = !car.dnf && car.trafficState === 'OVERTAKING';
        const overtakeGlowIntensity = isActivelyOvertaking ? 0.9 : 0;

        let lateralShift = 0;
        if (car.dnf) {
          lateralShift = 7.5;
        } else if (car.inPit) {
          lateralShift = -6.0;
        } else if (typeof car.laneOffset === 'number') {
          lateralShift = Math.max(-6.5, Math.min(6.5, car.laneOffset * 0.16));
        }

        const trackFraction = (((startFinishFraction + prog) % 1) + 1) % 1;
        const basePt = getPointAtNormalized(trackFraction);
        return {
          car,
          teamColor,
          currentOffset,
          livePos: car.pos,
          x: basePt.x + basePt.nx * lateralShift,
          y: basePt.y + basePt.ny * lateralShift,
          tx: basePt.tx,
          ty: basePt.ty,
          nx: basePt.nx,
          ny: basePt.ny,
          isActivelyOvertaking,
          overtakeGlowIntensity,
        };
      });
      pendingLiveEntriesRef.current = null;
    } else {
      const temp = racePositions.map((car) => {
        const teamColor = teamColorMap.get(car.teamId) || (car.isPlayer ? playerColor : '#38bdf8');
        const prevPos = car.prevPos || car.pos;
        const targetPos = car.pos;

        const { startGap, endGap } = resolveCarGapsSec(car);
        const startOffset = startGap / refLapSec;
        const endOffset = endGap / refLapSec;
        const clampedProg = Math.min(1, lapProgress);
        const currentOffset = startOffset + (endOffset - startOffset) * clampedProg;

        const gainedPositions = !car.dnf && !car.inPit && prevPos > targetPos;
        const lostPositions = !car.dnf && !car.inPit && prevPos < targetPos;

        return {
          car,
          teamColor,
          startOffset,
          endOffset,
          currentOffset,
          gainedPositions,
          lostPositions,
        };
      });

      const sortedByOffset = [...temp].sort((a, b) => {
        if (Boolean(a.car.dnf) !== Boolean(b.car.dnf)) return a.car.dnf ? 1 : -1;
        return a.currentOffset - b.currentOffset;
      });

      const livePosMap = new Map<string, number>();
      sortedByOffset.forEach((item, idx) => {
        livePosMap.set(item.car.driverName, idx + 1);
      });

      const firstActiveGps = sortedByOffset.find((x) => !x.car.dnf);
      const gpsEntries: LiveTrackStandingEntry[] = sortedByOffset.map((item, idx) => {
        const livePos = idx + 1;
        let liveGapStr = 'LÍDER';
        if (item.car.dnf) {
          liveGapStr = item.car.dnfReason === 'Falha no Motor' ? 'OUT (MOTOR)' : 'OUT (ACIDENTE)';
        } else if (livePos === 1 || !firstActiveGps) {
          liveGapStr = 'LÍDER';
        } else {
          const gapSec = Math.max(0, (item.currentOffset - firstActiveGps.currentOffset) * refLapSec);
          liveGapStr =
            gapSec >= refLapSec
              ? `+${Math.floor(gapSec / refLapSec)}V`
              : `+${Math.max(0.1, gapSec).toFixed(1)}s`;
        }
        return {
          driverName: item.car.driverName,
          livePos,
          liveGapStr,
        };
      });
      pendingLiveEntriesRef.current = gpsEntries;

      markers = temp.map((item) => {
        const { car, teamColor, endOffset, currentOffset, gainedPositions, lostPositions } = item;
        const livePos = livePosMap.get(car.driverName) ?? car.pos;

        let minRivalDist = 999;
        if (gainedPositions || lostPositions) {
          for (const other of temp) {
            if (other.car.driverName === car.driverName || other.car.dnf) continue;
            const dist = Math.abs(other.currentOffset - currentOffset);
            if (dist < minRivalDist) {
              minRivalDist = dist;
            }
          }
        }

        const inPassWindow = lapProgress <= 1 && gainedPositions && rawPhase > 0.04 && rawPhase < 0.96;
        const proximityBoost = minRivalDist < 0.025 ? Math.max(0, 1 - minRivalDist / 0.025) : 0;
        const sineBell = inPassWindow ? Math.sin(rawPhase * Math.PI) : 0;
        const overtakeGlowIntensity = inPassWindow ? Math.min(1, sineBell * 0.75 + proximityBoost * 0.55) : 0;
        const isActivelyOvertaking = overtakeGlowIntensity > 0.15;

        let lateralShift = 0;
        if (car.dnf) {
          lateralShift = 7.5;
        } else if (car.inPit && lapProgress <= 1) {
          lateralShift = -6.0;
        } else if (isActivelyOvertaking) {
          lateralShift = (4.8 + proximityBoost * 2.8) * Math.sin(rawPhase * Math.PI);
        } else if (lapProgress <= 1 && lostPositions && minRivalDist < 0.022 && rawPhase > 0.1 && rawPhase < 0.9) {
          lateralShift = -2.4 * Math.sin(rawPhase * Math.PI);
        }

        let trackFraction: number;
        if (car.dnf) {
          trackFraction = (0.18 + (car.startGridPos || 1) * 0.037) % 1;
        } else if (lapProgress > 1) {
          const remToFinishAt1 = ((endOffset % 1) + 1) % 1;
          const extraProgress = lapProgress - 1;
          if (extraProgress < remToFinishAt1) {
            trackFraction = 1 - remToFinishAt1 + extraProgress;
          } else {
            trackFraction = (extraProgress - remToFinishAt1) * 0.65;
          }
        } else {
          trackFraction = lapProgress - currentOffset;
        }

        const basePt = getPointAtNormalized(startFinishFraction + trackFraction);
        const x = basePt.x + basePt.nx * lateralShift;
        const y = basePt.y + basePt.ny * lateralShift;

        return {
          car,
          teamColor,
          currentOffset,
          livePos,
          x,
          y,
          tx: basePt.tx,
          ty: basePt.ty,
          nx: basePt.nx,
          ny: basePt.ny,
          isActivelyOvertaking,
          overtakeGlowIntensity,
        };
      });
    }
  }

  useEffect(() => {
    const entries = pendingLiveEntriesRef.current;
    if (!entries || entries.length === 0 || !onLiveTrackStandingsRef.current) return;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const orderKey = entries.map((e) => e.driverName).join('|');
    if (orderKey !== lastGpsOrderKeyRef.current || now - lastGpsEmitTimeRef.current >= 220) {
      lastGpsOrderKeyRef.current = orderKey;
      lastGpsEmitTimeRef.current = now;
      onLiveTrackStandingsRef.current(entries);
    }
  });

  // Build floating badges ONLY for P1, P2, P3, and the Player's driver ("VOCÊ")
  type FloatingBadge = {
    id: string;
    marker: ComputedCarMarker;
    label: string;
    bg: string;
    fg: string;
    border: string;
    bx: number;
    by: number;
    width: number;
    height: number;
    isPlayer: boolean;
  };

  const badges: FloatingBadge[] = [];
  if (hasTelemetryCars) {
    const labeledMarkers = markers.filter(
      (m) => m.livePos === 1 || m.livePos === 2 || m.livePos === 3 || m.car.isPlayer
    );

    // Sort labeled markers by priority: Player first, then P1, P2, P3
    labeledMarkers.sort((a, b) => a.livePos - b.livePos);

    labeledMarkers.forEach((m, idx) => {
      const isP1 = m.livePos === 1 && !m.car.dnf;
      const isP2 = m.livePos === 2 && !m.car.dnf;
      const isP3 = m.livePos === 3 && !m.car.dnf;
      const isFocusedPlayer = preferredDriverName
        ? m.car.driverName === preferredDriverName
        : m.car.isPlayer;
      const isTeammatePlayer = m.car.isPlayer && !isFocusedPlayer;
      const isPlayer = isFocusedPlayer;

      let label = `P${m.livePos}`;
      if (isFocusedPlayer) {
        label = m.car.dnf ? 'VOCÊ (OUT)' : `VOCÊ · P${m.livePos}`;
      } else if (isTeammatePlayer) {
        const shortName = m.car.driverName.split(' ').pop()?.slice(0, 3).toUpperCase() || 'EQP';
        label = m.car.dnf ? `${shortName} (OUT)` : `${shortName} · P${m.livePos}`;
      } else if (isP1) {
        label = 'P1';
      } else if (isP2) {
        label = 'P2';
      } else if (isP3) {
        label = 'P3';
      }

      let bg = '#14141c';
      let fg = '#ffffff';
      let border = m.teamColor;

      if (isFocusedPlayer) {
        bg = '#e6ff55';
        fg = '#070709';
        border = '#ffffff';
      } else if (isTeammatePlayer) {
        bg = '#1e293b';
        fg = '#38bdf8';
        border = '#38bdf8';
      } else if (isP1) {
        bg = '#facc15';
        fg = '#070709';
        border = '#fef08a';
      } else if (isP2) {
        bg = '#38bdf8';
        fg = '#070709';
        border = '#bae6fd';
      } else if (isP3) {
        bg = '#ff5f8f';
        fg = '#070709';
        border = '#fecdd3';
      }

      const width = isFocusedPlayer ? 50 : isTeammatePlayer ? 44 : 24;
      const height = 14;

      // Stagger initial badge anchor direction so P1, P2, P3, and VOCÊ naturally fan out
      const fanAngles = [-Math.PI * 0.65, Math.PI * 0.45, -Math.PI * 0.25, Math.PI * 0.75];
      const angle = fanAngles[idx % fanAngles.length];
      const dist = isPlayer ? 18 : 15;
      const bx = Math.max(width / 2 + 4, Math.min(296 - width / 2, m.x + Math.cos(angle) * dist + m.nx * 6));
      const by = Math.max(height / 2 + 4, Math.min(166 - height / 2, m.y + Math.sin(angle) * dist + m.ny * 6));

      badges.push({
        id: m.car.driverName,
        marker: m,
        label,
        bg,
        fg,
        border,
        bx,
        by,
        width,
        height,
        isPlayer,
      });
    });

    // Simple pairwise repulsion so P1, P2, P3, and VOCÊ labels never overlap each other
    for (let iter = 0; iter < 5; iter++) {
      for (let i = 0; i < badges.length; i++) {
        for (let j = i + 1; j < badges.length; j++) {
          const a = badges[i];
          const b = badges[j];
          const minDx = (a.width + b.width) / 2 + 4;
          const minDy = (a.height + b.height) / 2 + 3;
          const dx = b.bx - a.bx;
          const dy = b.by - a.by;
          if (Math.abs(dx) < minDx && Math.abs(dy) < minDy) {
            const pushX = (minDx - Math.abs(dx)) * 0.5 * (dx >= 0 ? 1 : -1);
            const pushY = (minDy - Math.abs(dy)) * 0.5 * (dy >= 0 ? 1 : -1);
            if (Math.abs(dx) / minDx < Math.abs(dy) / minDy) {
              a.by = Math.max(a.height / 2 + 3, Math.min(167 - a.height / 2, a.by - pushY));
              b.by = Math.max(b.height / 2 + 3, Math.min(167 - b.height / 2, b.by + pushY));
            } else {
              a.bx = Math.max(a.width / 2 + 3, Math.min(297 - a.width / 2, a.bx - pushX));
              b.bx = Math.max(b.width / 2 + 3, Math.min(297 - b.width / 2, b.bx + pushX));
            }
          }
        }
      }
    }
  }

  // Draw order for dots: regular cars first, then overtaking cars, then P3, P2, P1, and Player on very top
  const orderedMarkers = [...markers].sort((a, b) => {
    const score = (m: ComputedCarMarker) => {
      if (m.car.isPlayer) return 100;
      if (m.livePos === 1) return 90;
      if (m.livePos === 2) return 80;
      if (m.livePos === 3) return 70;
      if (m.isActivelyOvertaking) return 50;
      if (m.car.dnf) return 0;
      return 30 - m.livePos;
    };
    return score(a) - score(b);
  });

  return (
    <svg
      viewBox="0 0 300 170"
      width="100%"
      height="100%"
      preserveAspectRatio="xMidYMid meet"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      style={{ display: 'block' }}
    >
      <defs>
        <marker
          id={`pink-arrow-${uid}`}
          viewBox="0 0 10 10"
          refX="5"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto-start-reverse"
        >
          <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#ff5f8f" />
        </marker>
      </defs>

      {/* Track outer curb / runoff border */}
      <path
        d={svgPath}
        stroke="#15151c"
        strokeWidth="15"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Track asphalt surface */}
      <path
        d={svgPath}
        stroke="#272736"
        strokeWidth="8.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Soft Neon Racing Line Outer Glow (pure vector layer, immune to filter clipping) */}
      <path
        d={svgPath}
        stroke={accentColor}
        strokeOpacity={hasTelemetryCars ? '0.18' : '0.28'}
        strokeWidth="6.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Center Racing Line */}
      <path
        d={svgPath}
        stroke={accentColor}
        strokeOpacity={hasTelemetryCars ? '0.6' : '0.95'}
        strokeWidth={hasTelemetryCars ? '2.2' : '3'}
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Start / Finish Checkered Line Gate perpendicular to track start */}
      <g>
        <line
          x1={startFinishPoint.x - startFinishPoint.nx * 6.5}
          y1={startFinishPoint.y - startFinishPoint.ny * 6.5}
          x2={startFinishPoint.x + startFinishPoint.nx * 6.5}
          y2={startFinishPoint.y + startFinishPoint.ny * 6.5}
          stroke="#ffffff"
          strokeWidth="3"
          strokeLinecap="butt"
        />
        <line
          x1={startFinishPoint.x - startFinishPoint.nx * 6.5}
          y1={startFinishPoint.y - startFinishPoint.ny * 6.5}
          x2={startFinishPoint.x + startFinishPoint.nx * 6.5}
          y2={startFinishPoint.y + startFinishPoint.ny * 6.5}
          stroke="#ff5f8f"
          strokeWidth="3"
          strokeDasharray="2.5 2.5"
          strokeLinecap="butt"
        />
      </g>

      {/* Direction indicator arrow when not racing */}
      {showDirectionArrow && !hasTelemetryCars && (
        <path
          d={svgPath}
          stroke="transparent"
          strokeWidth="1"
          markerMid={`url(#pink-arrow-${uid})`}
          strokeDasharray="1 160"
        />
      )}

      {/* Live 20-Driver Dots & Overtake Telemetry */}
      {hasTelemetryCars && (
        <g>
          {/* 1. Render all 20 driver dots ("bolinhas") */}
          {orderedMarkers.map((m) => {
            const isPlayer = m.car.isPlayer;
            const isPodium = !m.car.dnf && (m.livePos === 1 || m.livePos === 2 || m.livePos === 3);
            const dotRadius = isPlayer ? 5.2 : m.livePos === 1 ? 4.8 : isPodium ? 4.3 : 3.5;

            return (
              <g key={m.car.driverName} opacity={m.car.dnf ? 0.42 : m.car.inPit ? 0.72 : 1}>
                {/* Luminous Overtake Trail & Halo when actively overtaking */}
                {m.isActivelyOvertaking && !m.car.dnf && (
                  <>
                    <line
                      x1={m.x}
                      y1={m.y}
                      x2={m.x - m.tx * 13}
                      y2={m.y - m.ty * 13}
                      stroke="#e6ff55"
                      strokeWidth="4.5"
                      strokeOpacity={0.35 * m.overtakeGlowIntensity}
                      strokeLinecap="round"
                    />
                    <line
                      x1={m.x}
                      y1={m.y}
                      x2={m.x - m.tx * 11}
                      y2={m.y - m.ty * 11}
                      stroke="#ffffff"
                      strokeWidth="2.2"
                      strokeOpacity={0.85 * m.overtakeGlowIntensity}
                      strokeLinecap="round"
                    />
                    <circle
                      cx={m.x}
                      cy={m.y}
                      r={dotRadius + 5.5}
                      fill="#e6ff55"
                      fillOpacity={0.22 * m.overtakeGlowIntensity}
                    />
                    <circle
                      cx={m.x}
                      cy={m.y}
                      r={dotRadius + 3.4}
                      fill="#e6ff55"
                      fillOpacity={0.38 * m.overtakeGlowIntensity}
                      stroke="#e6ff55"
                      strokeWidth="1.3"
                      strokeOpacity={0.95 * m.overtakeGlowIntensity}
                    />
                  </>
                )}

                {/* Player outer highlight ring */}
                {isPlayer && !m.car.dnf && (
                  <circle
                    cx={m.x}
                    cy={m.y}
                    r={dotRadius + 3.2}
                    fill={playerColor}
                    fillOpacity="0.24"
                    stroke="#e6ff55"
                    strokeWidth="1.3"
                  />
                )}

                {/* P1 Leader subtle gold aura */}
                {m.livePos === 1 && !isPlayer && !m.car.dnf && (
                  <circle
                    cx={m.x}
                    cy={m.y}
                    r={dotRadius + 2.4}
                    fill="#facc15"
                    fillOpacity="0.24"
                    stroke="#facc15"
                    strokeWidth="1"
                  />
                )}

                {/* Main Team-Colored Driver Bolinha */}
                <circle
                  cx={m.x}
                  cy={m.y}
                  r={dotRadius}
                  fill={m.car.dnf ? '#475569' : m.teamColor}
                  stroke={
                    isPlayer
                      ? '#ffffff'
                      : m.isActivelyOvertaking
                      ? '#e6ff55'
                      : m.livePos === 1
                      ? '#facc15'
                      : m.livePos === 2
                      ? '#38bdf8'
                      : m.livePos === 3
                      ? '#ff5f8f'
                      : '#070709'
                  }
                  strokeWidth={isPlayer || isPodium || m.isActivelyOvertaking ? '1.6' : '1.2'}
                />

                {/* Inner specular dot for Player and P1 */}
                {(isPlayer || m.livePos === 1) && !m.car.dnf && (
                  <circle cx={m.x} cy={m.y} r="1.6" fill="#ffffff" />
                )}
              </g>
            );
          })}

          {/* 2. Render fixed floating labels ONLY for P1, P2, P3, and Player ("VOCÊ") */}
          {badges.map((b) => (
            <g key={`badge-${b.id}`}>
              {/* Thin connector line from badge to driver dot */}
              <line
                x1={b.marker.x}
                y1={b.marker.y}
                x2={b.bx}
                y2={b.by}
                stroke={b.bg}
                strokeWidth="1.2"
                strokeOpacity="0.85"
              />
              <rect
                x={b.bx - b.width / 2}
                y={b.by - b.height / 2}
                width={b.width}
                height={b.height}
                rx="4"
                fill={b.bg}
                stroke={b.border}
                strokeWidth="1"
              />
              <text
                x={b.bx}
                y={b.by + 0.5}
                fill={b.fg}
                fontSize={b.isPlayer ? '7.2' : '7.5'}
                fontWeight="900"
                fontFamily="monospace"
                textAnchor="middle"
                dominantBaseline="middle"
              >
                {b.label}
              </text>
            </g>
          ))}
        </g>
      )}
    </svg>
  );
});

interface TireVectorProps {
  compound: TireCompound;
  className?: string;
  showLabelBadge?: boolean;
}

export const TireVector = React.memo(function TireVector({
  compound,
  className = 'w-12 h-12',
  showLabelBadge = true
}: TireVectorProps) {
  const config = (() => {
    switch (compound) {
      case 'Macio':
        return {
          stripeColor: '#ff2e2e',
          stripeGlow: '#ef4444',
          code: 'S',
          isWet: false,
          isHeavyWet: false
        };
      case 'Médio':
        return {
          stripeColor: '#facc15',
          stripeGlow: '#eab308',
          code: 'M',
          isWet: false,
          isHeavyWet: false
        };
      case 'Duro':
        return {
          stripeColor: '#f8fafc',
          stripeGlow: '#cbd5e1',
          code: 'H',
          isWet: false,
          isHeavyWet: false
        };
      case 'Chuva Leve':
        return {
          stripeColor: '#10b981',
          stripeGlow: '#059669',
          code: 'CL',
          isWet: true,
          isHeavyWet: false
        };
      case 'Chuva Pesada':
      default:
        return {
          stripeColor: '#3b82f6',
          stripeGlow: '#2563eb',
          code: 'CP',
          isWet: true,
          isHeavyWet: true
        };
    }
  })();

  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label={`Pneu ${compound}`}
    >
      {/* Ground shadow */}
      <ellipse cx="62" cy="108" rx="38" ry="6" fill="#000000" fillOpacity="0.55" />

      {/* 3D Rear Tread Depth Cylinder (gives 3/4 F1 tire width illusion) */}
      <ellipse cx="66" cy="60" rx="44" ry="44" fill="#0d0e13" stroke="#1e202b" strokeWidth="2" />

      {/* Wet Tire Tread Grooves on the Outer Shoulder */}
      {config.isWet ? (
        <g opacity="0.85">
          {/* Deep water drainage grooves carved into the tread shoulder */}
          <path d="M66 16 L82 22 M78 22 L94 30 M88 34 L103 44 M92 50 L108 58 M90 66 L106 74 M84 82 L99 90 M70 96 L84 102" stroke={config.stripeColor} strokeWidth={config.isHeavyWet ? '2.6' : '1.8'} strokeLinecap="round" strokeOpacity="0.65" />
          <path d="M62 17 L76 23 M74 25 L89 33 M84 37 L98 47 M88 53 L103 61 M86 69 L101 77 M80 85 L94 93" stroke="#050508" strokeWidth="3.2" strokeLinecap="round" />
          {config.isHeavyWet && (
            <>
              {/* Circumferential rain evacuation channel */}
              <path d="M 72 19 A 42 42 0 0 1 72 101" stroke="#38bdf8" strokeWidth="1.6" strokeDasharray="4 4" strokeOpacity="0.6" />
            </>
          )}
        </g>
      ) : (
        /* Slick Tire Specular Rubber Sheen on the Shoulder */
        <path
          d="M 70 18 A 42 42 0 0 1 106 60"
          stroke="#ffffff"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeOpacity="0.12"
        />
      )}

      {/* Main Front Tire Sidewall (Vulcanized Dark Racing Rubber) */}
      <circle cx="56" cy="60" r="44" fill="#151720" stroke="#2a2d3d" strokeWidth="2" />
      <circle cx="56" cy="60" r="40" fill="#10121a" />

      {/*Grooved Outer Rubber Ring for Rain Tires */}
      {config.isWet && (
        <circle
          cx="56"
          cy="60"
          r="42"
          stroke="#07080c"
          strokeWidth="3"
          strokeDasharray={config.isHeavyWet ? '5 4' : '8 5'}
        />
      )}

      {/* SIGNATURE F1 COLORED SIDEWALL STRIPE (TIRA DA COR) - TWO BOLD PIRELLI ARCS */}
      {/* Outer subtle glow ring */}
      <circle
        cx="56"
        cy="60"
        r="33.5"
        stroke={config.stripeGlow}
        strokeWidth="7.5"
        strokeOpacity="0.22"
      />
      {/* Top Colored Stripe Arc */}
      <path
        d="M 25.5 46 A 33.5 33.5 0 0 1 86.5 46"
        stroke={config.stripeColor}
        strokeWidth="5.5"
        strokeLinecap="round"
      />
      {/* Bottom Colored Stripe Arc */}
      <path
        d="M 86.5 74 A 33.5 33.5 0 0 1 25.5 74"
        stroke={config.stripeColor}
        strokeWidth="5.5"
        strokeLinecap="round"
      />

      {/* Sidewall Accent Ticks between the two stripe arcs */}
      <circle cx="23" cy="60" r="2.3" fill={config.stripeColor} />
      {!showLabelBadge && <circle cx="89" cy="60" r="2.3" fill={config.stripeColor} />}

      {/* Inner Tire Bead & Carbon-Alloy 18" F1 Wheel Rim */}
      <circle cx="56" cy="60" r="24" fill="#090a0f" stroke="#33384d" strokeWidth="2.2" />

      {/* Glowing Carbon Ceramic Brake Disc & Caliper inside Rim */}
      <circle cx="56" cy="60" r="17" fill="#181b26" stroke="#252a3a" strokeWidth="1.5" />
      <path
        d="M 43 49 A 16 16 0 0 1 54 44"
        stroke={config.stripeColor}
        strokeWidth="4.5"
        strokeLinecap="round"
      />

      {/* 10-Spoke Forged Magnesium F1 Wheel Spokes */}
      <g stroke="#434963" strokeWidth="2.2" strokeLinecap="round">
        <line x1="56" y1="36" x2="56" y2="84" />
        <line x1="32" y1="60" x2="80" y2="60" />
        <line x1="39" y1="43" x2="73" y2="77" />
        <line x1="73" y1="43" x2="39" y2="77" />
      </g>

      {/* Wheel Hub & Colored Center Lock Nut (Porca Central F1) */}
      <circle cx="56" cy="60" r="8.5" fill="#0e1017" stroke="#525875" strokeWidth="1.8" />
      <circle cx="56" cy="60" r="4.5" fill={config.stripeColor} />
      <circle cx="56" cy="60" r="1.8" fill="#070709" />

      {/* Compound Code Pill Badge on the Right Sidewall */}
      {showLabelBadge && (
        <g>
          <rect
            x="74"
            y="50"
            width="30"
            height="20"
            rx="6"
            fill="#070709"
            stroke={config.stripeColor}
            strokeWidth="2"
          />
          <text
            x="89"
            y="63.5"
            textAnchor="middle"
            fill={config.stripeColor}
            fontSize="10.5"
            fontFamily="monospace"
            fontWeight="900"
          >
            {config.code}
          </text>
        </g>
      )}
    </svg>
  );
});

interface PodiumDriverVectorProps {
  place: 1 | 2 | 3;
  helmetColor: string;
  helmetSecondaryColor?: string;
  suitColor: string;
  suitSecondaryColor?: string;
  className?: string;
}

export function PodiumDriverVector({
  place,
  helmetColor,
  helmetSecondaryColor = '#1e3a8a',
  suitColor,
  suitSecondaryColor = '#ffffff',
  className = 'w-20 h-24'
}: PodiumDriverVectorProps) {
  const trophyColor = place === 1 ? '#e6ff55' : place === 2 ? '#38bdf8' : '#ff5f8f';
  const isWinner = place === 1;

  return (
    <svg
      viewBox="0 0 200 220"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      {/* Subtle aura glow behind winner */}
      {isWinner && (
        <circle cx="100" cy="105" r="72" fill="#e6ff55" fillOpacity="0.12" />
      )}

      {/* Left Arm (Raised in celebration for 1st, on hip for 2nd/3rd) */}
      {isWinner ? (
        <g>
          <path
            d="M58 132 C38 118, 28 95, 32 68"
            stroke={suitColor}
            strokeWidth="22"
            strokeLinecap="round"
          />
          <path
            d="M58 132 C38 118, 28 95, 32 68"
            stroke="#0f172a"
            strokeWidth="26"
            strokeLinecap="round"
            opacity="0.25"
          />
          <path
            d="M55 128 C40 115, 31 94, 34 72"
            stroke={suitSecondaryColor}
            strokeWidth="4"
            strokeLinecap="round"
          />
          {/* Left Racing Glove */}
          <circle cx="32" cy="62" r="11" fill="#0f172a" stroke={suitSecondaryColor} strokeWidth="2.5" />
        </g>
      ) : (
        <g>
          <path
            d="M58 132 C38 144, 36 168, 52 182"
            stroke="#0f172a"
            strokeWidth="25"
            strokeLinecap="round"
          />
          <path
            d="M58 132 C38 144, 36 168, 52 182"
            stroke={suitColor}
            strokeWidth="19"
            strokeLinecap="round"
          />
          <circle cx="55" cy="184" r="9.5" fill="#0f172a" stroke={suitSecondaryColor} strokeWidth="2" />
        </g>
      )}

      {/* Right Arm Raising Trophy */}
      <g>
        <path
          d="M142 132 C162 118, 170 94, 164 66"
          stroke="#0f172a"
          strokeWidth="25"
          strokeLinecap="round"
        />
        <path
          d="M142 132 C162 118, 170 94, 164 66"
          stroke={suitColor}
          strokeWidth="19"
          strokeLinecap="round"
        />
        <path
          d="M144 128 C160 115, 166 94, 162 70"
          stroke={suitSecondaryColor}
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        {/* Right Racing Glove holding Trophy */}
        <circle cx="164" cy="62" r="10.5" fill="#0f172a" stroke={suitSecondaryColor} strokeWidth="2.5" />

        {/* Championship GP Trophy in Hand */}
        <g transform="translate(144, 12)">
          <path
            d="M10 8 L30 8 L27 28 C26 35, 14 35, 13 28 Z"
            fill={trophyColor}
            stroke="#0f172a"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <path
            d="M10 12 C3 12, 3 23, 12 24 M30 12 C37 12, 37 23, 28 24"
            stroke={trophyColor}
            strokeWidth="3"
            strokeLinecap="round"
          />
          <rect x="17" y="33" width="6" height="11" fill={trophyColor} stroke="#0f172a" strokeWidth="2" />
          <rect x="11" y="43" width="18" height="6" rx="2" fill="#1e293b" stroke="#0f172a" strokeWidth="2" />
        </g>
      </g>

      {/* Racing Suit Torso & Shoulders */}
      <path
        d="M52 118 C52 108, 68 102, 100 102 C132 102, 148 108, 148 118 L156 212 L44 212 Z"
        fill={suitColor}
        stroke="#0f172a"
        strokeWidth="5.5"
        strokeLinejoin="round"
      />

      {/* Racing Suit Vertical Chest Racing Stripes */}
      <path d="M74 105 L68 210" stroke={suitSecondaryColor} strokeWidth="7" />
      <path d="M126 105 L132 210" stroke={suitSecondaryColor} strokeWidth="7" />
      <path d="M100 104 L100 210" stroke="#0f172a" strokeWidth="4" />

      {/* Shoulder Epaulets & HANS Collar */}
      <path d="M55 112 L78 105 L78 115 L53 122 Z" fill="#0f172a" stroke={suitSecondaryColor} strokeWidth="2" />
      <path d="M145 112 L122 105 L122 115 L147 122 Z" fill="#0f172a" stroke={suitSecondaryColor} strokeWidth="2" />
      <rect x="82" y="96" width="36" height="14" rx="5" fill="#1e293b" stroke="#0f172a" strokeWidth="4" />

      {/* Team Chest Badge & Racing Belt */}
      <rect x="108" y="128" width="18" height="11" rx="2.5" fill="#0f172a" stroke={suitSecondaryColor} strokeWidth="2" />
      <rect x="47" y="186" width="106" height="14" rx="4" fill="#0f172a" stroke={suitSecondaryColor} strokeWidth="2.5" />
      <rect x="91" y="184" width="18" height="18" rx="3" fill={trophyColor} stroke="#0f172a" strokeWidth="3" />

      {/* DRIVER HELMET ON HEAD (Front-3/4 Heroic View) */}
      <g transform="translate(46, 12)">
        {/* Helmet Shell */}
        <path
          d="M14 58 C12 26, 32 6, 54 6 C76 6, 96 26, 94 58 L92 78 C90 88, 76 94, 54 94 C32 94, 18 88, 16 78 Z"
          fill={helmetColor}
          stroke="#0f172a"
          strokeWidth="5.5"
          strokeLinejoin="round"
        />

        {/* Helmet Top & Side Secondary Stripes */}
        <path
          d="M36 9 C48 5, 60 5, 72 9 L66 36 L42 36 Z"
          fill={helmetSecondaryColor}
          stroke="#0f172a"
          strokeWidth="3"
        />
        <path
          d="M16 66 L36 74 L72 74 L92 66 L90 80 C84 88, 70 92, 54 92 C38 92, 24 88, 18 80 Z"
          fill={helmetSecondaryColor}
        />

        {/* Crisp White Pinstripes */}
        <path d="M38 10 L43 34 M70 10 L65 34" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" />

        {/* Aerodynamic Dark Visor */}
        <path
          d="M18 38 C32 33, 76 33, 90 38 L88 60 C74 67, 34 67, 20 60 Z"
          fill="#090d16"
          stroke="#0f172a"
          strokeWidth="4.5"
          strokeLinejoin="round"
        />

        {/* Visor Tear-off Strip & Cyan Mirror Glint */}
        <path d="M25 41 L42 39 L36 58 L22 55 Z" fill="#38bdf8" fillOpacity="0.65" />
        <path d="M47 39 L53 39 L48 59 L42 58 Z" fill="#38bdf8" fillOpacity="0.4" />
        <line x1="24" y1="37" x2="84" y2="37" stroke={trophyColor} strokeWidth="3" strokeLinecap="round" />

        {/* Chin Vent */}
        <rect x="44" y="77" width="20" height="7" rx="2.5" fill="#1e293b" stroke="#0f172a" strokeWidth="2.5" />
      </g>
    </svg>
  );
}

interface ChampionshipTrophyVectorProps {
  className?: string;
  accentColor?: string;
  label?: string;
  category?: 'kart' | 'f3' | 'f2' | 'f1';
  championName?: string;
}

export function ChampionshipTrophyVector({
  className = 'w-24 h-28',
  accentColor = '#e6ff55',
  label = 'CAMPEÃO',
  category = 'f1',
  championName,
}: ChampionshipTrophyVectorProps) {
  const rawUid = useId();
  const uid = rawUid.replace(/[^a-zA-Z0-9_-]/g, '');

  const palette =
    category === 'f1'
      ? {
          metalLight: '#fff7c2',
          metalMid: '#facc15',
          metalDeep: '#ca8a04',
          metalDark: '#78350f',
          rimStroke: '#fef08a',
          jewel: accentColor,
          plaqueText: '#fef08a',
        }
      : category === 'f2'
      ? {
          metalLight: '#fef3c7',
          metalMid: '#fbbf24',
          metalDeep: '#d97706',
          metalDark: '#78350f',
          rimStroke: '#fde68a',
          jewel: '#38bdf8',
          plaqueText: '#fde68a',
        }
      : category === 'f3'
      ? {
          metalLight: '#f8fafc',
          metalMid: '#e2e8f0',
          metalDeep: '#94a3b8',
          metalDark: '#334155',
          rimStroke: '#ffffff',
          jewel: accentColor,
          plaqueText: '#f8fafc',
        }
      : {
          metalLight: '#fef08a',
          metalMid: '#f59e0b',
          metalDeep: '#b45309',
          metalDark: '#713f12',
          rimStroke: '#fde047',
          jewel: accentColor,
          plaqueText: '#fef08a',
        };

  const formattedChampion = championName
    ? championName.toUpperCase().slice(0, 18)
    : '';

  return (
    <svg
      viewBox="0 0 240 268"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      <defs>
        <linearGradient id={`trophy-metal-${uid}`} x1="42" y1="24" x2="198" y2="205" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={palette.metalLight} />
          <stop offset="28%" stopColor={palette.metalMid} />
          <stop offset="62%" stopColor={palette.metalDeep} />
          <stop offset="100%" stopColor={palette.metalDark} />
        </linearGradient>
        <linearGradient id={`trophy-metal-v-${uid}`} x1="120" y1="26" x2="120" y2="196" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={palette.metalLight} />
          <stop offset="45%" stopColor={palette.metalMid} />
          <stop offset="100%" stopColor={palette.metalDark} />
        </linearGradient>
        <linearGradient id={`trophy-shine-${uid}`} x1="72" y1="30" x2="136" y2="165" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.92" />
          <stop offset="42%" stopColor={palette.metalLight} stopOpacity="0.32" />
          <stop offset="100%" stopColor={palette.metalDeep} stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`trophy-pedestal-${uid}`} x1="58" y1="196" x2="182" y2="256" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1e293b" />
          <stop offset="45%" stopColor="#0f172a" />
          <stop offset="100%" stopColor="#020617" />
        </linearGradient>
        <linearGradient id={`trophy-plaque-${uid}`} x1="72" y1="214" x2="168" y2="244" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#422006" />
          <stop offset="50%" stopColor="#1c1917" />
          <stop offset="100%" stopColor="#292524" />
        </linearGradient>
        <radialGradient id={`trophy-aura-${uid}`} cx="50%" cy="44%" r="50%">
          <stop offset="0%" stopColor={accentColor} stopOpacity="0.48" />
          <stop offset="52%" stopColor={palette.metalMid} stopOpacity="0.18" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0" />
        </radialGradient>
        <clipPath id={`trophy-cup-clip-${uid}`}>
          <path d="M68 40 L172 40 L160 118 C154 148, 137 162, 120 162 C103 162, 86 148, 80 118 Z" />
        </clipPath>
      </defs>

      {/* Radiant Aura & Concentric Victory Rings */}
      <circle cx="120" cy="116" r="106" fill={`url(#trophy-aura-${uid})`} />
      <circle
        cx="120"
        cy="112"
        r="84"
        stroke={accentColor}
        strokeOpacity="0.32"
        strokeWidth="1.4"
        strokeDasharray="6 6"
      />
      <circle
        cx="120"
        cy="112"
        r="68"
        stroke={palette.metalMid}
        strokeOpacity="0.24"
        strokeWidth="1"
      />

      {/* Sculpted Laurel Wreath Leaves (Left & Right) */}
      <g opacity="0.72" stroke={palette.metalMid} strokeWidth="1.4" fill={palette.metalMid} fillOpacity="0.22">
        <path d="M54 156 C30 132, 28 84, 56 52 C44 86, 46 122, 68 146 Z" />
        <path d="M186 156 C210 132, 212 84, 184 52 C196 86, 194 122, 172 146 Z" />
        <path d="M40 124 L51 118 M36 102 L48 99 M42 80 L53 82" strokeLinecap="round" />
        <path d="M200 124 L189 118 M204 102 L192 99 M198 80 L187 82" strokeLinecap="round" />
      </g>

      {/* Ornate Swept Aero Handles (Outer Metallic + Inner Specular Rim) */}
      <path
        d={
          category === 'f1'
            ? 'M72 52 C32 46, 26 106, 76 126'
            : category === 'f2'
            ? 'M72 56 C36 52, 34 112, 78 122'
            : 'M74 58 C42 58, 42 110, 78 118'
        }
        stroke={`url(#trophy-metal-${uid})`}
        strokeWidth="9.5"
        strokeLinecap="round"
      />
      <path
        d={
          category === 'f1'
            ? 'M72 52 C38 48, 33 100, 76 120'
            : 'M72 56 C42 54, 40 105, 78 116'
        }
        stroke="#ffffff"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeOpacity="0.72"
      />
      <path
        d={
          category === 'f1'
            ? 'M168 52 C208 46, 214 106, 164 126'
            : category === 'f2'
            ? 'M168 56 C204 52, 206 112, 162 122'
            : 'M166 58 C198 58, 198 110, 162 118'
        }
        stroke={`url(#trophy-metal-${uid})`}
        strokeWidth="9.5"
        strokeLinecap="round"
      />
      <path
        d={
          category === 'f1'
            ? 'M168 52 C202 48, 207 100, 164 120'
            : 'M168 56 C198 54, 200 105, 162 116'
        }
        stroke="#ffffff"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeOpacity="0.72"
      />

      {/* Main Sculpted Cup Body */}
      <path
        d="M68 40 L172 40 L160 118 C154 148, 137 162, 120 162 C103 162, 86 148, 80 118 Z"
        fill={`url(#trophy-metal-${uid})`}
        stroke={palette.rimStroke}
        strokeWidth="2.4"
        strokeLinejoin="round"
      />

      {/* Sculpted Vertical Fluting & Racing Checkered Collar inside Cup */}
      <g clipPath={`url(#trophy-cup-clip-${uid})`}>
        {/* Specular Light Band */}
        <path d="M76 42 L109 42 L102 142 C90 134, 82 116, 78 90 Z" fill={`url(#trophy-shine-${uid})`} />
        {/* Secondary Rim Highlight */}
        <path d="M150 42 L162 42 L152 134 L142 134 Z" fill="#ffffff" fillOpacity="0.16" />
        {/* Shadow Contour on Right */}
        <path d="M136 42 L172 42 L160 156 L126 156 Z" fill="#000000" fillOpacity="0.14" />
        {/* Checkered Motorsport Collar Band */}
        <rect x="66" y="48" width="108" height="7" fill="#0f172a" fillOpacity="0.45" />
        <g fill="#ffffff" fillOpacity="0.75">
          <rect x="74" y="48" width="6" height="3.5" />
          <rect x="86" y="48" width="6" height="3.5" />
          <rect x="98" y="48" width="6" height="3.5" />
          <rect x="110" y="48" width="6" height="3.5" />
          <rect x="122" y="48" width="6" height="3.5" />
          <rect x="134" y="48" width="6" height="3.5" />
          <rect x="146" y="48" width="6" height="3.5" />
          <rect x="158" y="48" width="6" height="3.5" />
          <rect x="80" y="51.5" width="6" height="3.5" />
          <rect x="92" y="51.5" width="6" height="3.5" />
          <rect x="104" y="51.5" width="6" height="3.5" />
          <rect x="116" y="51.5" width="6" height="3.5" />
          <rect x="128" y="51.5" width="6" height="3.5" />
          <rect x="140" y="51.5" width="6" height="3.5" />
          <rect x="152" y="51.5" width="6" height="3.5" />
        </g>
      </g>

      {/* Top Sculpted Rim & Deep Cup Interior */}
      <ellipse cx="120" cy="40" rx="52" ry="9" fill={palette.metalLight} stroke={palette.metalDeep} strokeWidth="2.2" />
      <ellipse cx="120" cy="40" rx="43" ry="5" fill="#451a03" fillOpacity="0.88" />
      <ellipse cx="120" cy="40" rx="34" ry="2.4" fill={palette.metalMid} fillOpacity="0.24" />

      {/* Center Motorsport Crest Medallion */}
      <circle cx="120" cy="96" r="24" fill="#0f172a" fillOpacity="0.28" stroke={palette.metalLight} strokeWidth="1.4" />
      <polygon
        points="120,76 125.5,89 140,90 129,99.5 132.5,113.5 120,105.5 107.5,113.5 111,99.5 100,90 114.5,89"
        fill="#ffffff"
        stroke={palette.metalDeep}
        strokeWidth="1.5"
      />
      <circle cx="120" cy="96" r="5" fill={palette.jewel} />

      {/* Sculpted Collar, Knop & Fluted Stem */}
      <rect x="104" y="160" width="32" height="10" rx="5" fill={palette.metalLight} stroke={palette.metalDark} strokeWidth="1.8" />
      <path
        d="M110 170 L130 170 L138 196 L102 196 Z"
        fill={`url(#trophy-metal-v-${uid})`}
        stroke={palette.rimStroke}
        strokeWidth="1.8"
      />
      <ellipse cx="120" cy="182" rx="16" ry="5" fill={palette.metalMid} stroke={palette.metalDark} strokeWidth="1.4" />

      {/* Multi-Tiered Obsidian & Gold Championship Pedestal */}
      <rect x="80" y="194" width="80" height="10" rx="4" fill={palette.metalMid} stroke={palette.metalLight} strokeWidth="1.5" />
      <path
        d="M62 204 L178 204 L186 248 C186.6 252, 183.8 255, 180 255 L60 255 C56.2 255, 53.4 252, 54 248 Z"
        fill={`url(#trophy-pedestal-${uid})`}
        stroke={accentColor}
        strokeWidth="2.2"
      />
      {/* Top Bevel Sheen on Pedestal */}
      <line x1="68" y1="207" x2="172" y2="207" stroke="#ffffff" strokeOpacity="0.22" strokeWidth="1.4" />

      {/* Engraved Metallic Championship Plaque */}
      <rect
        x="70"
        y="213"
        width="100"
        height="34"
        rx="5"
        fill={`url(#trophy-plaque-${uid})`}
        stroke={palette.metalMid}
        strokeWidth="1.6"
      />
      <circle cx="76" cy="219" r="1.4" fill={palette.metalMid} />
      <circle cx="164" cy="219" r="1.4" fill={palette.metalMid} />
      <circle cx="76" cy="241" r="1.4" fill={palette.metalMid} />
      <circle cx="164" cy="241" r="1.4" fill={palette.metalMid} />

      <text
        x="120"
        y={formattedChampion ? '226.5' : '233.5'}
        textAnchor="middle"
        fill={accentColor}
        fontSize={formattedChampion ? '8.5' : '10.5'}
        fontFamily="monospace"
        fontWeight="900"
        letterSpacing="1.1"
      >
        {label}
      </text>
      {formattedChampion && (
        <text
          x="120"
          y="240"
          textAnchor="middle"
          fill={palette.plaqueText}
          fontSize="8.8"
          fontFamily="sans-serif"
          fontWeight="800"
          letterSpacing="0.5"
        >
          {formattedChampion}
        </text>
      )}

      {/* Subtle Gleam Sparkles */}
      <g fill={palette.metalLight}>
        <path d="M44 40 L46 46 L52 48 L46 50 L44 56 L42 50 L36 48 L42 46 Z" />
        <path d="M196 36 L198 43 L205 45 L198 47 L196 54 L194 47 L187 45 L194 43 Z" />
        <circle cx="120" cy="14" r="3.2" fill={accentColor} />
        <circle cx="38" cy="132" r="2.2" fill={palette.metalMid} />
        <circle cx="202" cy="136" r="2.4" fill={palette.metalMid} />
      </g>
    </svg>
  );
}

interface VictoryConfettiParticlesProps {
  intensity?: 'standard' | 'championship';
}

export function VictoryConfettiParticles({
  intensity = 'championship',
}: VictoryConfettiParticlesProps) {
  const pieces = useMemo(() => {
    const count = intensity === 'championship' ? 64 : 40;
    const palette = ['#e6ff55', '#facc15', '#38bdf8', '#ff5f8f', '#10b981', '#ffffff'];
    return Array.from({ length: count }, (_, i) => {
      const leftPct = (i * 17.3 + (i % 7) * 5.1) % 100;
      const delaySec = ((i * 0.19) % 2.6).toFixed(2);
      const durationSec = (2.6 + ((i * 7) % 18) * 0.14).toFixed(2);
      const sizePx = 6 + (i % 5) * 2;
      const color = palette[i % palette.length];
      const isRibbon = i % 3 !== 0;
      const driftPx = ((i % 2 === 0 ? 1 : -1) * (18 + (i % 6) * 9));
      const rotateDeg = (i * 47) % 360;
      return {
        id: i,
        leftPct,
        delaySec,
        durationSec,
        sizePx,
        color,
        isRibbon,
        driftPx,
        rotateDeg,
      };
    });
  }, [intensity]);

  const sparks = useMemo(() => {
    const count = intensity === 'championship' ? 24 : 14;
    const palette = ['#e6ff55', '#facc15', '#38bdf8', '#ffffff'];
    return Array.from({ length: count }, (_, i) => ({
      id: i,
      leftPct: 12 + ((i * 13.7) % 76),
      topPct: 15 + ((i * 19.3) % 70),
      delaySec: ((i * 0.23) % 2.2).toFixed(2),
      durationSec: (1.5 + (i % 5) * 0.35).toFixed(2),
      color: palette[i % palette.length],
      size: 4 + (i % 4) * 2,
    }));
  }, [intensity]);

  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden z-30 select-none"
      aria-hidden="true"
    >
      <style>{`
        @keyframes apexConfettiFall {
          0% {
            transform: translate3d(0, -12%, 0) rotate(0deg) scale(0.9);
            opacity: 0;
          }
          12% {
            opacity: 1;
          }
          85% {
            opacity: 0.95;
          }
          100% {
            transform: translate3d(var(--confetti-drift, 24px), 108vh, 0) rotate(720deg) scale(1);
            opacity: 0;
          }
        }
        @keyframes apexSparklePulse {
          0%, 100% {
            transform: scale(0.2) rotate(0deg);
            opacity: 0;
          }
          50% {
            transform: scale(1.35) rotate(90deg);
            opacity: 0.95;
          }
        }
      `}</style>

      {/* Falling Confetti Ribbons & Particles */}
      {pieces.map((p) => (
        <span
          key={`confetti-${p.id}`}
          style={{
            left: `${p.leftPct}%`,
            top: '-24px',
            width: `${p.sizePx}px`,
            height: `${p.isRibbon ? Math.round(p.sizePx * 2.1) : p.sizePx}px`,
            backgroundColor: p.color,
            boxShadow: `0 0 10px ${p.color}80`,
            borderRadius: p.isRibbon ? '2px' : '9999px',
            animation: `apexConfettiFall ${p.durationSec}s cubic-bezier(0.22, 0.61, 0.36, 1) ${p.delaySec}s infinite`,
            ['--confetti-drift' as any]: `${p.driftPx}px`,
            transform: `rotate(${p.rotateDeg}deg)`,
          }}
          className="absolute block"
        />
      ))}

      {/* Glowing Golden & Cyan Burst Sparks */}
      {sparks.map((s) => (
        <span
          key={`spark-${s.id}`}
          style={{
            left: `${s.leftPct}%`,
            top: `${s.topPct}%`,
            width: `${s.size}px`,
            height: `${s.size}px`,
            backgroundColor: s.color,
            boxShadow: `0 0 14px 3px ${s.color}`,
            animation: `apexSparklePulse ${s.durationSec}s ease-in-out ${s.delaySec}s infinite`,
          }}
          className="absolute rounded-full"
        />
      ))}
    </div>
  );
}




