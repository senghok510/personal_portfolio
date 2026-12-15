import { Figure } from "@/components/figures/figure-kit";
import { blackout, filtering, rssmConfig, seconds } from "@/lib/rssm-lab/data";

const BAR_W = 320;
const BAR_H = 150;
const CH_W = 360;
const CH_H = 200;

const RSSM = "#d97706";
const EKF = "#2563eb";
const SENSOR = "#a8a29e";

const bars = [
  { key: "sensor", top: "raw reading", bottom: "believe it", value: filtering.sensorRmse, fill: SENSOR },
  { key: "rssm", top: "RSSM", bottom: "learned", value: filtering.rssmRmse, fill: RSSM },
  { key: "ekf", top: "EKF", bottom: "told the physics", value: filtering.ekfRmse, fill: EKF },
];

export function RssmResults() {
  const barMax = Math.max(...bars.map((b) => b.value)) * 1.15;
  const bw = 52;
  const gap = (BAR_W - 52 - bars.length * bw) / (bars.length - 1);

  const rows = blackout;
  const yMax = Math.max(...rows.map((r) => Math.max(r.rssmErr, r.rssmSpread, r.ekfErr))) * 1.1;
  const xMax = rows[rows.length - 1].stepsBlind;
  const cx = (k: number) => 34 + (k / xMax) * (CH_W - 44);
  const cy = (v: number) => CH_H - 26 - (v / yMax) * (CH_H - 42);
  const path = (get: (r: (typeof rows)[number]) => number) =>
    rows.map((r, i) => `${i === 0 ? "M" : "L"}${cx(r.stepsBlind).toFixed(1)} ${cy(get(r)).toFixed(1)}`).join(" ");

  const last = rows[rows.length - 1];
  const first = rows[0];

  return (
    <Figure
      label="Figure 6"
      title="What the model is actually worth, measured"
      note={`${rssmConfig.episodes} episodes`}
      caption={
        <>
          Left: root-mean-square distance from the true bob position while the sensor is on,
          over {rssmConfig.episodes} fresh episodes, after a {rssmConfig.warmup}-step warm-up.
          The RSSM roughly halves the noise of the raw reading
          ({filtering.sensorRmse.toFixed(3)} → {filtering.rssmRmse.toFixed(3)} bob radii) without
          ever being told the equations of motion. An extended Kalman filter that <em>is</em>{" "}
          told them, and is given the true sensor variance, halves it again
          ({filtering.ekfRmse.toFixed(3)}) — knowing the physics is worth about a factor of two
          here, and that is the honest price of learning it instead. Right: what happens with
          the sensor off. The RSSM&rsquo;s error grows from {first.rssmErr.toFixed(2)} to{" "}
          {last.rssmErr.toFixed(2)} over {last.stepsBlind} steps ({seconds(last.stepsBlind)} s),
          and its belief spread grows with it — roughly{" "}
          {(last.rssmSpread / last.rssmErr).toFixed(1)}× the error throughout, so the cloud is a
          usable, if slightly pessimistic, estimate of how wrong the cloud is. The EKF, dead
          reckoning on exact physics with no process noise to speak of, barely drifts at all.
        </>
      }
    >
      <div className="grid gap-6 sm:grid-cols-[minmax(0,320px)_minmax(0,1fr)]">
        <div>
          <h4 className="mb-1 text-[11px] font-semibold tracking-[0.1em] text-stone-500 uppercase">
            Sensor on · position RMSE
          </h4>
          <svg viewBox={`0 0 ${BAR_W} ${BAR_H}`} className="w-full" role="img"
               aria-label="Position RMSE for the raw sensor, the RSSM and an extended Kalman filter">
            <line x1={34} y1={BAR_H - 26} x2={BAR_W - 6} y2={BAR_H - 26} stroke="#d6d3d1" />
            {bars.map((b, i) => {
              const x = 40 + i * (bw + gap);
              const h = ((b.value / barMax) * (BAR_H - 46));
              return (
                <g key={b.key}>
                  <rect x={x} y={BAR_H - 26 - h} width={bw} height={h} fill={b.fill} rx={2} />
                  <text x={x + bw / 2} y={BAR_H - 32 - h} textAnchor="middle" fill="#44403c"
                        style={{ fontSize: 11, fontWeight: 600 }}>
                    {b.value.toFixed(3)}
                  </text>
                  <text x={x + bw / 2} y={BAR_H - 13} textAnchor="middle" fill="#78716c"
                        style={{ fontSize: 9.5 }}>
                    {b.top}
                  </text>
                  <text x={x + bw / 2} y={BAR_H - 3} textAnchor="middle" fill="#a8a29e"
                        style={{ fontSize: 9.5 }}>
                    {b.bottom}
                  </text>
                </g>
              );
            })}
            <text x={30} y={BAR_H - 22} textAnchor="end" fill="#a8a29e" style={{ fontSize: 9.5 }}>0</text>
            <text x={30} y={18} textAnchor="end" fill="#a8a29e" style={{ fontSize: 9.5 }}>
              {barMax.toFixed(2)}
            </text>
          </svg>
        </div>

        <div>
          <h4 className="mb-1 text-[11px] font-semibold tracking-[0.1em] text-stone-500 uppercase">
            Sensor off · error and belief spread vs steps blind
          </h4>
          <svg viewBox={`0 0 ${CH_W} ${CH_H}`} className="w-full" role="img"
               aria-label="Error and belief spread against the number of steps without a reading">
            <line x1={34} y1={CH_H - 26} x2={CH_W - 10} y2={CH_H - 26} stroke="#d6d3d1" />
            <line x1={34} y1={16} x2={34} y2={CH_H - 26} stroke="#d6d3d1" />
            {[0, 10, 20, 30].filter((k) => k <= xMax).map((k) => (
              <g key={k}>
                <line x1={cx(k)} y1={CH_H - 26} x2={cx(k)} y2={CH_H - 22} stroke="#d6d3d1" />
                <text x={cx(k)} y={CH_H - 12} textAnchor="middle" fill="#a8a29e"
                      style={{ fontSize: 9.5 }}>{k}</text>
              </g>
            ))}
            <text x={CH_W - 10} y={CH_H - 2} textAnchor="end" fill="#a8a29e" style={{ fontSize: 9.5 }}>
              steps with no reading
            </text>
            <text x={30} y={20} textAnchor="end" fill="#a8a29e" style={{ fontSize: 9.5 }}>
              {yMax.toFixed(2)}
            </text>
            <text x={30} y={CH_H - 22} textAnchor="end" fill="#a8a29e" style={{ fontSize: 9.5 }}>0</text>

            <path d={path((r) => r.rssmSpread)} fill="none" stroke={RSSM} strokeWidth={1.8}
                  strokeDasharray="5 3" />
            <path d={path((r) => r.rssmErr)} fill="none" stroke={RSSM} strokeWidth={2.4} />
            <path d={path((r) => r.ekfErr)} fill="none" stroke={EKF} strokeWidth={2.2} />

            <text x={cx(xMax) - 2} y={cy(last.rssmSpread) - 6} textAnchor="end" fill={RSSM}
                  style={{ fontSize: 10, fontWeight: 600 }}>belief spread</text>
            <text x={cx(xMax) - 2} y={cy(last.rssmErr) - 6} textAnchor="end" fill={RSSM}
                  style={{ fontSize: 10, fontWeight: 600 }}>RSSM error</text>
            <text x={cx(xMax) - 2} y={cy(last.ekfErr) - 7} textAnchor="end" fill={EKF}
                  style={{ fontSize: 10, fontWeight: 600 }}>EKF error</text>
          </svg>
        </div>
      </div>
    </Figure>
  );
}
