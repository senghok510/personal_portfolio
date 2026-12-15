import type { Metadata } from "next";
import Link from "next/link";
import { Formula, M } from "@/components/formula";
import { KalmanGain } from "@/components/rssm/kalman-gain";
import { KalmanStep } from "@/components/rssm/kalman-step";
import { KalmanTrack } from "@/components/rssm/kalman-track";
import { PendulumLab } from "@/components/rssm/pendulum-lab";
import { ReadingRail, type RailSection } from "@/components/rssm/reading-rail";
import { RssmGraph } from "@/components/rssm/rssm-graph";
import { RssmResults } from "@/components/rssm/rssm-results";
import { blackout, filtering, recovery, rssmConfig, seconds } from "@/lib/rssm-lab/data";
import { scalarExample, scalarStep, trackConfig } from "@/lib/kalman-lab/kalman";
import { formatDate, posts } from "@/lib/posts";

const post = posts.find((p) => p.slug === "rssm-kalman-filter")!;

export const metadata: Metadata = {
  title: post.title,
  description: post.summary,
};

const ex = scalarStep();
const blindEnd = blackout[blackout.length - 1];
const blindStart = blackout[0];
const spreadRatio = blindEnd.rssmSpread / blindEnd.rssmErr;

function Section({
  title,
  id,
  minutes,
  children,
}: {
  title: string;
  id?: string;
  minutes?: number;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="mt-12 scroll-mt-20">
      <div className="flex flex-wrap items-baseline gap-x-3">
        <h2 className="text-xs font-semibold tracking-[0.15em] text-stone-400 uppercase">
          {title}
        </h2>
        {minutes ? (
          <span className="font-mono text-[10px] text-stone-300">{minutes} min</span>
        ) : null}
      </div>
      <div className="mt-4 space-y-4 leading-relaxed text-stone-700">{children}</div>
    </section>
  );
}

function Ref({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="underline decoration-stone-300 underline-offset-4 hover:decoration-stone-500"
    >
      {children}
    </a>
  );
}

function Code({ children }: { children: string }) {
  return (
    <pre className="overflow-x-auto rounded-lg border border-stone-200 bg-stone-50 p-4 font-mono text-[13px] leading-relaxed text-stone-800">
      <code>{children}</code>
    </pre>
  );
}

function Note({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-stone-200 bg-stone-50 px-4 py-3 text-sm leading-relaxed text-stone-600">
      <span className="font-medium text-stone-900">{title}</span> {children}
    </div>
  );
}

/** A variable, with the sentence I wish someone had given me first. */
function Term({
  symbol,
  name,
  children,
}: {
  symbol: React.ReactNode;
  name: string;
  children: React.ReactNode;
}) {
  return (
    <div className="border-l-2 border-stone-200 pl-3">
      <dt className="flex flex-wrap items-baseline gap-x-2">
        <span className="font-mono text-sm font-medium text-stone-900">{symbol}</span>
        <span className="text-sm font-medium text-stone-900">{name}</span>
      </dt>
      <dd className="mt-0.5 text-sm leading-relaxed text-stone-600">{children}</dd>
    </div>
  );
}

/** A derivation kept out of the main flow until the reader asks for it. */
function Derivation({
  title,
  children,
  kind = "Derivation",
}: {
  title: string;
  children: React.ReactNode;
  kind?: string;
}) {
  return (
    <details className="group rounded-lg border border-stone-200 bg-white">
      <summary className="flex cursor-pointer list-none flex-wrap items-baseline gap-x-2 gap-y-1 px-4 py-3 marker:hidden hover:bg-stone-50 focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-inset focus-visible:outline-none [&::-webkit-details-marker]:hidden">
        <span className="rounded border border-stone-300 bg-stone-50 px-1.5 py-0.5 text-[10px] font-semibold tracking-[0.1em] text-stone-500 uppercase">
          {kind}
        </span>
        <span className="text-sm font-medium text-stone-900">{title}</span>
        <span className="ml-auto shrink-0 text-xs text-accent">
          <span className="group-open:hidden">show ↓</span>
          <span className="hidden group-open:inline">hide ↑</span>
        </span>
      </summary>
      <div className="space-y-3 border-t border-stone-100 px-4 py-4 text-sm leading-relaxed text-stone-700">
        {children}
      </div>
    </details>
  );
}

/** A self-check question whose answer stays hidden until expanded. */
function Check({
  n,
  question,
  children,
}: {
  n: number;
  question: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border-l-4 border-stone-300 bg-stone-50 px-4 py-3">
      <div className="text-[10px] font-semibold tracking-[0.1em] text-stone-500 uppercase">
        Question {n}
      </div>
      <p className="mt-1 text-sm leading-relaxed font-medium text-stone-900">{question}</p>
      <details className="group mt-2">
        <summary className="cursor-pointer list-none text-sm font-medium text-accent marker:hidden focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1 focus-visible:outline-none [&::-webkit-details-marker]:hidden">
          <span className="underline decoration-accent/40 underline-offset-4 group-open:hidden">
            Show the answer ↓
          </span>
          <span className="hidden underline decoration-accent/40 underline-offset-4 group-open:inline">
            Hide it again ↑
          </span>
        </summary>
        <div className="mt-2 space-y-2 text-sm leading-relaxed text-stone-700">{children}</div>
      </details>
    </div>
  );
}

/** Something to try in the figures on this page. */
function Exercise({
  n,
  title,
  children,
  hint,
}: {
  n: number;
  title: string;
  children: React.ReactNode;
  hint: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border border-accent/30 bg-accent-soft/50 p-4">
      <div className="flex flex-wrap items-baseline gap-x-2">
        <span className="rounded border border-accent/40 bg-white px-1.5 py-0.5 text-[10px] font-semibold tracking-[0.1em] text-accent uppercase">
          Exercise {n}
        </span>
        <span className="text-sm font-medium text-stone-900">{title}</span>
      </div>
      <div className="mt-2 space-y-2 text-sm leading-relaxed text-stone-700">{children}</div>
      <details className="group mt-3">
        <summary className="cursor-pointer list-none text-sm font-medium text-accent marker:hidden focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1 focus-visible:outline-none [&::-webkit-details-marker]:hidden">
          <span className="underline decoration-accent/40 underline-offset-4 group-open:hidden">
            What to expect ↓
          </span>
          <span className="hidden underline decoration-accent/40 underline-offset-4 group-open:inline">
            Hide it again ↑
          </span>
        </summary>
        <div className="mt-2 space-y-2 text-sm leading-relaxed text-stone-700">{hint}</div>
      </details>
    </div>
  );
}

const CONTENTS = [
  ["problem", "1 · A sensor that lies, and a variable you never see", "The problem", 3],
  ["predict", "2 · Predict: the belief that moves and widens", "Predict", 4],
  ["correct", "3 · Correct: two opinions, multiplied", "Correct", 4],
  ["track", "4 · The hidden variable, on a real run", "Hidden variable", 3],
  ["breaks", "5 · Where the Kalman filter runs out", "Where it runs out", 2],
  ["rssm", "6 · The RSSM: the same loop, learned", "The RSSM", 5],
  ["pendulum", "7 · The pendulum", "The pendulum", 4],
  ["measured", "8 · Measured against a filter that knows the physics", "Measured", 3],
  ["training", "9 · How it was trained: the ELBO and free nats", "Training", 3],
  ["sidebyside", "10 · Side by side", "Side by side", 2],
  ["conclusion", "11 · Conclusion", "Conclusion", 2],
  ["references", "12 · References", "References", 1],
] as const;

const RAIL: RailSection[] = CONTENTS.map(([id, , short, minutes]) => ({ id, short, minutes }));
const TOTAL_MINUTES = CONTENTS.reduce((a, c) => a + c[3], 0);

const KEYWORDS = [
  ["Prior", "what you believe before looking"],
  ["Posterior", "what you believe after looking"],
  ["Innovation", "the part of a reading you could not have predicted"],
  ["Kalman gain", "how much of that part you act on"],
  ["Covariance P", "how wrong you expect to be, and in which directions"],
  ["Process noise Q", "an admission that your model is incomplete"],
  ["Measurement noise R", "an admission that your sensor is not the truth"],
  ["RSSM", "a recurrent state-space model: the same loop, learned"],
  ["h, the memory", "the deterministic part that never gets lost"],
  ["z, the stochastic state", "the uncertain part, redrawn every step"],
  ["KL(q ‖ p)", "surprise in nats — the innovation's learned cousin"],
  ["Free nats", "a floor on the KL, so the latent state stays useful"],
] as const;

const kalmanLoop = `# the whole filter, in five lines

# predict — move the belief, and make it wider
x = F @ x + B @ u                 # where the model says we are now
P = F @ P @ F.T + Q               # P only ever grows here

# correct — pull it toward the reading, and make it narrower
y = z - H @ x                     # innovation: what the reading added
K = P @ H.T @ inv(H @ P @ H.T + R)  # gain: how much of it to believe
x = x + K @ y
P = (I - K @ H) @ P               # P only ever shrinks here`;

const rssmLoop = `# the same five lines, with every part replaced by a network

h = GRU(h, concat(z, a))              # the memory moves forward

mu_p, sigma_p = prior(h)              # predict, without looking
if observation is not None:
    mu_q, sigma_q = posterior(h, o)   # correct, with the sensor
    z = mu_q + sigma_q * randn()
    surprise = KL(q || p)             # the innovation, in nats
else:
    z = mu_p + sigma_p * randn()      # imagine: roll on the prior alone

o_hat = decoder(h, z)                 # render the belief back out`;

export default function RssmKalmanPost() {
  return (
    <>
      <ReadingRail sections={RAIL} />
      <article className="mx-auto w-full max-w-3xl px-6 py-12">
        <header>
          <p className="text-sm text-stone-500">
            {formatDate(post.date)} · {post.readingTime}
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-stone-900 sm:text-3xl">
            {post.title}
          </h1>
          <p className="mt-4 leading-relaxed text-stone-600">{post.summary}</p>
          <div className="mt-4 flex flex-wrap gap-2 text-xs">
            {post.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full border border-stone-200 px-2.5 py-0.5 text-stone-500"
              >
                {tag}
              </span>
            ))}
          </div>
        </header>

        <div className="mt-8 rounded-xl border border-stone-200 bg-white px-5 py-4 text-sm leading-relaxed text-stone-600">
          <p>
            Two filters, sixty years apart, running the same loop. The Kalman filter writes down
            the physics and computes the optimal correction; a recurrent state-space model — the
            world model inside{" "}
            <Ref href="https://arxiv.org/abs/1811.04551">PlaNet</Ref> and{" "}
            <Ref href="https://arxiv.org/abs/1912.01603">Dreamer</Ref> — learns both from data.
            This post starts with the first, slowly, with every variable named in plain words,
            and then does the second on a pendulum you can poke. Six figures; the pendulum model
            runs its own inference in your browser.
          </p>
        </div>

        <nav className="mt-6 rounded-xl border border-stone-200 bg-stone-50/60 px-5 py-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-[11px] font-semibold tracking-[0.12em] text-stone-400 uppercase">
              Contents
            </p>
            <p className="font-mono text-[11px] text-stone-400">
              {TOTAL_MINUTES} min in total
            </p>
          </div>
          <ol className="mt-3 space-y-1 text-sm">
            {CONTENTS.map(([id, label, , minutes]) => (
              <li key={id} className="flex items-baseline gap-3">
                <a
                  href={`#${id}`}
                  className="text-stone-600 underline decoration-stone-300 underline-offset-4 hover:text-stone-900"
                >
                  {label}
                </a>
                <span
                  aria-hidden
                  className="mx-1 hidden h-px min-w-4 flex-1 self-center bg-stone-200 sm:block"
                />
                <span className="ml-auto shrink-0 font-mono text-[11px] text-stone-400 sm:ml-0">
                  {minutes} min
                </span>
              </li>
            ))}
          </ol>
          <p className="mt-3 text-[12px] leading-relaxed text-stone-500">
            Sections 2 to 4 are the Kalman filter and can be read on their own. Sections 6 to 9
            are the RSSM and assume them.
          </p>
        </nav>

        <div className="mt-4 rounded-xl border border-stone-200 bg-white px-5 py-4">
          <p className="text-[11px] font-semibold tracking-[0.12em] text-stone-400 uppercase">
            Keywords
          </p>
          <dl className="mt-2 grid gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2">
            {KEYWORDS.map(([word, gloss]) => (
              <div key={word} className="flex flex-wrap items-baseline gap-x-2">
                <dt className="font-medium text-stone-800">{word}</dt>
                <dd className="text-[13px] text-stone-500">{gloss}</dd>
              </div>
            ))}
          </dl>
        </div>

        {/* ------------------------------------------------------------- 1 */}

        <Section id="problem" title="1 · A sensor that lies, and a variable you never see" minutes={3}>
          <p>
            Here is the situation both halves of this post are about. Something is moving. You
            cannot see it. You have a sensor that reports on it, and the sensor is wrong — not
            maliciously, just noisily, a bit differently each time. And the thing you most want
            to know is not even the thing being measured.
          </p>
          <p>
            A train on a straight track, say, with a trackside radar that reports its position to
            within a few metres. You want to know where the train is, which the radar nearly
            tells you. But you also want to know how fast it is going, and{" "}
            <em>nothing measures speed at all</em>. Speed has to be reconstructed from the way
            the position readings move, which is hard precisely because those readings jitter: a
            train sitting still looks, to a radar, like a train jiggling back and forth at a few
            metres per second.
          </p>
          <p>
            The naive fixes both fail in instructive ways. Believe each reading as it arrives and
            your position estimate inherits all the sensor&rsquo;s noise, and your speed estimate
            — the difference between consecutive readings — inherits roughly{" "}
            <em>twice</em> it. Average the last ten readings instead and the noise falls, but now
            you are reporting where the train was five steps ago, which for anything that
            accelerates is its own kind of wrong. Smoothing trades noise for lag, and there is no
            setting of the window that makes both small.
          </p>
          <p>
            The Kalman filter&rsquo;s answer is to stop treating the problem as smoothing and
            start treating it as a two-sided argument. You have a <em>model</em> — trains carry
            on at roughly the speed they were doing — and you have a <em>sensor</em>. Each is
            wrong in a known, quantified way. At every step, make both of them state an opinion,
            and combine the two in proportion to how trustworthy each is. That is the whole idea,
            and the rest of this section-and-a-half is just making &ldquo;opinion&rdquo; and
            &ldquo;in proportion&rdquo; precise.
          </p>
          <Note title="Why this matters for deep learning.">
            A world model in reinforcement learning has the same shape: hidden state, noisy or
            partial observations, and a need to roll forward without observations when it
            imagines. The RSSM in sections 6 to 9 is, structurally, the loop below with every
            fixed matrix replaced by a neural network — and once you see it that way, the KL
            term in its loss stops being a piece of variational boilerplate and becomes
            something you can point at in a figure.
          </Note>
        </Section>

        {/* ------------------------------------------------------------- 2 */}

        <Section id="predict" title="2 · Predict: the belief that moves and widens" minutes={4}>
          <p>
            The first move is to stop storing an answer and start storing a{" "}
            <em>belief</em>. Not &ldquo;the train is at 20 m&rdquo;, but &ldquo;the train is at
            20 m, and I would not be surprised to be 2 m out&rdquo;. In the Kalman filter that
            belief is always a Gaussian, so two numbers hold it: a mean and a spread.
          </p>

          <dl className="space-y-3">
            <Term symbol="x̂" name="the state estimate">
              Your current best guess, as a vector. For the train,{" "}
              <M math="\hat{x} = (\text{position}, \text{speed})" />. Note that speed is in the
              state even though nothing measures it — that is deliberate, and it is how the
              filter gets to have an opinion about it at all.
            </Term>
            <Term symbol="P" name="the covariance">
              How wrong you expect <M math="\hat{x}" /> to be, and in which directions. The
              diagonal is the variance of each component on its own; the off-diagonal entries are
              the interesting part. A positive position–speed entry says &ldquo;if I am
              underestimating the position I am probably underestimating the speed too&rdquo;,
              and that correlation is the channel through which a position reading is allowed to
              change your mind about speed. Without it the filter could never learn speed from
              position.
            </Term>
            <Term symbol="F" name="the dynamics model">
              How the state moves on its own in one step. For a train,{" "}
              <M math="\text{position} \mathrel{+}= \text{speed} \cdot \Delta t" /> and speed
              stays put: <M math="F = \begin{psmallmatrix} 1 & \Delta t \\ 0 & 1\end{psmallmatrix}" />.
              This is the physics you are asserting. It is going to be wrong — trains accelerate
              — and the next variable is where you confess that.
            </Term>
            <Term symbol="Q" name="the process noise">
              An admission that <M math="F" /> is incomplete. It is the covariance of everything
              the model leaves out: wind, gradient, the driver&rsquo;s right hand. Set it too
              small and you are claiming your physics is perfect, so the filter stops listening
              to the sensor and sails confidently past every change of speed. Set it too large
              and you are claiming to know nothing, so the filter believes every reading and you
              are back to raw noise.
            </Term>
          </dl>

          <p>
            With those four, predicting is two lines. The mean rides the model forward, and the
            spread grows:
          </p>

          <Formula math="\hat{x}^- = F\hat{x} + Bu, \qquad P^- = FPF^\top + Q" />

          <p>
            The minus superscript means &ldquo;before this step&rsquo;s reading&rdquo;. This is
            the <b>prior</b>: what you would believe if you shut your eyes and let the clock run.
            And the thing worth staring at is{" "}
            <M math="P^- = FPF^\top + Q" />: both terms can only add. <M math="FPF^\top" /> is
            your old uncertainty carried through the dynamics — and for the train the dynamics
            feed speed uncertainty into position uncertainty, because if you are not sure how
            fast it is going then after a second you are less sure where it is. Then{" "}
            <M math="+\,Q" /> piles the model&rsquo;s own fallibility on top.{" "}
            <b>Prediction never makes you more certain.</b> It cannot: no new information entered
            the room.
          </p>

          <KalmanStep />

          <p>
            Figure 1 walks one second of this. The belief starts at{" "}
            <M math={`\\mathcal{N}(${scalarExample.x0},\\ ${scalarExample.sigma0}^2)`} />,
            predicting slides it {scalarExample.velocity * scalarExample.dt} m to the right and
            widens it from {scalarExample.sigma0} m to {ex.prior.sigma.toFixed(2)} m — the
            quadrature sum of what you already did not know and the{" "}
            {scalarExample.sigmaQ} m the model itself can be out by. Only then does a reading
            arrive, and section 3 is about what to do with it.
          </p>

          <Check
            n={1}
            question={
              <>
                If you predict ten steps in a row without ever getting a reading, what does the
                spread do?
              </>
            }
          >
            <p>
              It grows every single step, and for a constant-velocity model it grows{" "}
              <em>faster than linearly</em> in the position component, because the speed
              uncertainty keeps being integrated into the position uncertainty. In Figure 3 you
              can watch exactly this: a {trackConfig.blindLen}-step blackout takes the ±2σ band
              from a few metres to tens of metres. That runaway is the honest answer to &ldquo;how
              long can I coast without a sensor?&rdquo; — and the same curve, measured on the
              learned model, is the right-hand panel of Figure 6.
            </p>
          </Check>
        </Section>

        {/* ------------------------------------------------------------- 3 */}

        <Section id="correct" title="3 · Correct: two opinions, multiplied" minutes={4}>
          <p>
            Now the radar speaks. Call the reading <M math="z" />. It is not the state — it is
            some function of the state, plus noise:
          </p>

          <Formula math="z = H x + v, \qquad v \sim \mathcal{N}(0, R)" />

          <dl className="space-y-3">
            <Term symbol="H" name="the observation model">
              What the sensor looks at. The radar sees position and not speed, so{" "}
              <M math="H = (1\ \ 0)" />. It is <em>H</em> that makes a variable &ldquo;hidden&rdquo;:
              speed has no column of its own in anything you measure.
            </Term>
            <Term symbol="R" name="the measurement noise">
              An admission that the sensor is not the truth. The covariance of a single reading
              around the real value — the radar&rsquo;s datasheet, essentially.
            </Term>
            <Term symbol="y = z − Hx̂⁻" name="the innovation">
              The gap between what the sensor said and what you had predicted it would say.
              This, and only this, is new information. If the reading is exactly what you
              expected, you learn nothing, and the filter correctly does nothing. A{" "}
              <em>persistently</em> large innovation means your model is wrong rather than your
              sensor unlucky, which is the basis of most fault detection built on these filters.
            </Term>
            <Term symbol="K" name="the Kalman gain">
              How much of the innovation to act on. Not whether to believe the sensor — how far
              to walk toward it.
            </Term>
          </dl>

          <p>And the correction, which is the part everyone eventually memorises:</p>

          <Formula math="K = P^- H^\top (H P^- H^\top + R)^{-1}, \quad \hat{x} = \hat{x}^- + Ky, \quad P = (I - KH)P^-" />

          <p>
            In one dimension the gain loses its matrices and becomes completely transparent:
          </p>

          <Formula math="K = \frac{P^-}{P^- + R}" />

          <p>
            Read that as a ratio of ignorances. <M math="P^-" /> is how unsure your prediction is;{" "}
            <M math="R" /> is how unsure the sensor is. The gain is the sensor&rsquo;s share of
            the total. If your prediction is ten times sharper than the reading,{" "}
            <M math="K \approx 0.09" /> and you barely move. If the reading is ten times sharper
            than your prediction, <M math="K \approx 0.91" /> and you all but jump onto it. In
            Figure 1 the two were comparable — {ex.prior.sigma.toFixed(2)} m against{" "}
            {scalarExample.sigmaR} m — so <M math="K" /> came out at{" "}
            {ex.gain.toFixed(2)} and the posterior landed{" "}
            {(ex.gain * 100).toFixed(0)}% of the way across.
          </p>
          <p>
            The second thing to notice is <M math="P = (I - KH)P^-" />. Since{" "}
            <M math="K" /> is between 0 and 1, this can only shrink.{" "}
            <b>Correcting never makes you less certain</b>, exactly as predicting never made you
            more certain. The filter is a two-stroke engine: predict inflates the belief, correct
            deflates it, and the equilibrium between the two is where the filter settles.
          </p>
          <p>
            And the posterior is sharper than <em>both</em> of its parents. That still looks like
            a trick the first few times you see it — 2.5 m and 3 m combining into{" "}
            {ex.posterior.sigma.toFixed(2)} m — but it is just what multiplying two Gaussians
            does. Two independent weak opinions genuinely are worth more than either.
          </p>

          <KalmanGain />

          <Derivation title="Why the product of two Gaussians gives exactly these formulas">
            <p>
              Take the scalar case. The prior is{" "}
              <M math="\mathcal{N}(\mu_1, \sigma_1^2)" /> and the reading, read as a likelihood
              over the state, is <M math="\mathcal{N}(\mu_2, \sigma_2^2)" />. Multiply the two
              densities and collect the terms in the exponent that involve{" "}
              <M math="x" />:
            </p>
            <Formula math="-\tfrac{1}{2}\left[\frac{(x-\mu_1)^2}{\sigma_1^2} + \frac{(x-\mu_2)^2}{\sigma_2^2}\right] = -\tfrac{1}{2}\frac{(x-\mu)^2}{\sigma^2} + \text{const}" />
            <p>Matching the coefficient of <M math="x^2" /> gives the precisions adding:</p>
            <Formula math="\frac{1}{\sigma^2} = \frac{1}{\sigma_1^2} + \frac{1}{\sigma_2^2} \quad\Longrightarrow\quad \sigma^2 = \frac{\sigma_1^2\sigma_2^2}{\sigma_1^2+\sigma_2^2}" />
            <p>and matching the coefficient of <M math="x" /> gives the mean:</p>
            <Formula math="\mu = \frac{\sigma_2^2\mu_1 + \sigma_1^2\mu_2}{\sigma_1^2+\sigma_2^2} = \mu_1 + \frac{\sigma_1^2}{\sigma_1^2+\sigma_2^2}(\mu_2-\mu_1)" />
            <p>
              The second form is the Kalman update, with{" "}
              <M math="K = \sigma_1^2/(\sigma_1^2+\sigma_2^2) = P^-/(P^-+R)" /> and{" "}
              <M math="\mu_2 - \mu_1" /> the innovation. Substituting that{" "}
              <M math="K" /> into <M math="\sigma^2" /> gives{" "}
              <M math="\sigma^2 = (1-K)\sigma_1^2" />, which is{" "}
              <M math="P = (I-KH)P^-" /> in one dimension. So the Kalman filter is not an
              algorithm someone invented on top of Bayes&rsquo; rule — for Gaussians it{" "}
              <em>is</em> Bayes&rsquo; rule, written in the two numbers that happen to be
              sufficient.
            </p>
            <p>
              Weighting each mean by the <em>other&rsquo;s</em> variance is the detail worth
              keeping: you move toward whichever opinion is sharper. That is precision-weighted
              averaging, and it is the thing the posterior network of an RSSM has to learn to
              imitate without ever being handed a variance.
            </p>
          </Derivation>

          <Code>{kalmanLoop}</Code>

          <Check
            n={2}
            question={<>What happens if you set R to zero — a sensor you believe completely?</>}
          >
            <p>
              <M math="K \to 1" />, so <M math="\hat{x}" /> jumps onto every reading and{" "}
              <M math="P \to 0" />: the filter claims certainty and keeps claiming it. The next
              predict step re-inflates <M math="P" /> by <M math="Q" /> only, so the filter
              becomes a one-step-lagged copy of the sensor, noise and all. The dual failure, with{" "}
              <M math="Q = 0" />, is worse because it is quieter: <M math="P" /> shrinks toward
              zero over time, <M math="K" /> follows it, and the filter stops listening{" "}
              <em>permanently</em> — serenely confident and increasingly wrong. Both failures are
              visible in Figure 3 if you push the sliders to their ends.
            </p>
          </Check>
        </Section>

        {/* ------------------------------------------------------------- 4 */}

        <Section id="track" title="4 · The hidden variable, on a real run" minutes={3}>
          <p>
            Figure 3 is {trackConfig.steps} steps of the actual train. The filter&rsquo;s model
            says constant velocity; the train accelerates away, coasts, eases off, then gets
            shoved about by the track. So the model is wrong on purpose, which is the only
            honest way to look at <M math="Q" />.
          </p>

          <KalmanTrack />

          <p>
            Three things in that figure are worth more than the equations. First, the filter
            beats the raw radar by about a third in RMSE while introducing almost no lag — the
            thing the moving average could not do. Second, the <em>speed</em> panel: a quantity
            no sensor ever touched, tracked to within a few metres per second, purely because{" "}
            <M math="P" /> has an off-diagonal entry and <M math="F" /> couples the two. That is
            the filter inferring a hidden variable, and it is exactly the trick the pendulum
            model needs in section 7, where angular velocity is similarly invisible.
          </p>
          <p>
            Third, the blackout. With no readings the correct step is skipped entirely, the band
            fans out, and the estimate coasts on dead reckoning. The band is the useful part: it
            grows to cover the growing error, so the filter is wrong but not <em>deluded</em>.
            And on the first reading back the gain spikes to nearly 1 — the filter has correctly
            worked out that its own prediction is now the weaker of the two opinions, and all
            but throws it away. Hold on to that spike; its learned counterpart is a spike of KL
            in Figure 5.
          </p>

          <Exercise
            n={1}
            title="Make the filter worse than the sensor it is filtering"
            hint={
              <p>
                Drop the process noise to its minimum. The filter decides its constant-velocity
                story is near-perfect, the gain collapses, and the estimate sails straight
                through the braking phase while the readings pile up on the other side of the
                line. The RMSE readout goes above the raw-sensor number: a confidently wrong
                filter is worse than no filter. Then push <M math="q" /> to maximum and watch the
                estimate become a noisy copy of the radar. The useful range is surprisingly
                wide in between, which is why this filter survived sixty years of people tuning
                it by hand.
              </p>
            }
          >
            <p>
              In Figure 3, find settings where the <em>filter RMSE</em> is worse than the{" "}
              <em>raw sensor</em> RMSE. There are two different ways to do it, and they fail for
              opposite reasons.
            </p>
          </Exercise>
        </Section>

        {/* ------------------------------------------------------------- 5 */}

        <Section id="breaks" title="5 · Where the Kalman filter runs out" minutes={2}>
          <p>
            Everything above rests on three assumptions, and the order in which they break
            determines the next sixty years of the field.
          </p>
          <p>
            <b>Linearity.</b> <M math="F" /> and <M math="H" /> are matrices. A pendulum&rsquo;s
            dynamics are <M math="\ddot\theta = -(g/L)\sin\theta" />, which is not. The standard
            repair is the <em>extended</em> Kalman filter: keep the equations, but linearise
            around the current estimate each step by taking Jacobians. It works well when the
            curvature is mild, and it is the yardstick I measure the RSSM against in section 8.
            The{" "}
            <Ref href="https://doi.org/10.1117/12.280797">unscented</Ref> filter does better by
            pushing a handful of chosen points through the true nonlinearity instead of
            differentiating it; particle filters, such as the{" "}
            <Ref href="https://doi.org/10.1049/ip-f-2.1993.0015">bootstrap filter</Ref>, drop
            Gaussians altogether and carry a cloud of samples — which, keep in mind, is what the
            amber dots in Figure 5 are.
          </p>
          <p>
            <b>Gaussian noise.</b> Fine for radar. Hopeless for the case where the state is
            multimodal — &ldquo;the robot is in one of two corridors&rdquo; is not a shape any
            single Gaussian can hold.
          </p>
          <p>
            <b>That you can write the model down at all.</b> This is the one that actually
            stops you. To build the filter in section 4 I had to know that position integrates
            velocity, that the radar sees position, and roughly how noisy each was. Now suppose
            the observation is a 64×64 image from a camera bolted to a robot. What is{" "}
            <M math="H" />? There is no matrix from &ldquo;joint angles and velocities&rdquo; to
            &ldquo;pixels&rdquo;. What is the state, even? Nobody gets to specify it. And{" "}
            <M math="Q" /> and <M math="R" />, which were datasheet numbers, are now properties
            of a rendering pipeline and a plastic chassis.
          </p>
          <p>
            That is the opening an RSSM walks through. Keep the loop — predict, correct, repeat,
            carry uncertainty — and learn every box in it from data: the state space, the
            dynamics, the observation model, and the trust ratio that used to be the Kalman
            gain.
          </p>
        </Section>

        {/* ------------------------------------------------------------- 6 */}

        <Section id="rssm" title="6 · The RSSM: the same loop, learned" minutes={5}>
          <p>
            A recurrent state-space model is the architecture at the centre of{" "}
            <Ref href="https://arxiv.org/abs/1811.04551">PlaNet</Ref> and the Dreamer line of
            agents. It is a learned latent-variable sequence model, and the reason it is built
            the way it is becomes much easier to see once you have the filter in your head.
          </p>
          <p>
            The design decision that defines it is <em>splitting the state in two</em>. One half
            is deterministic, one half is stochastic, and each half fixes a failure the other
            half has.
          </p>

          <dl className="space-y-3">
            <Term symbol="h_t" name="the deterministic memory">
              A plain GRU hidden state, {rssmConfig.hDim} units here. It is computed from the
              last state and the last action with no randomness at all, so information put into
              it survives arbitrarily many steps — it is the notebook that cannot get lost. Its
              job is long-range context: which way the pendulum is swinging, roughly how fast,
              what the motor has been doing. A purely stochastic chain would forget all of that,
              because every step would resample and noise would accumulate.
            </Term>
            <Term symbol="z_t" name="the stochastic state">
              A {rssmConfig.zDim}-dimensional sample, drawn fresh every step. It is the part of
              the state the model is <em>uncertain</em> about, and the reason it exists is that a
              deterministic recurrent model cannot represent not knowing. Ask a GRU to predict
              the future and it returns one future — a blurry average of the possibilities,
              which is not a possibility. Sampling <M math="z" /> lets the model hold several
              futures at once and lets you draw them.
            </Term>
            <Term symbol="a_{t-1}" name="the action">
              What you did last step. The motor torque here. The filter&rsquo;s{" "}
              <M math="Bu" /> term, under a different name.
            </Term>
            <Term symbol="o_t" name="the observation">
              What the sensor said. Two numbers here — a noisy bob position. In PlaNet it is an
              image, which is the whole point: nothing in the architecture cares.
            </Term>
          </dl>

          <p>Then the two distributions that are the heart of this post:</p>

          <dl className="space-y-3">
            <Term symbol="p(z_t | h_t)" name="the prior — predict, without looking">
              Given only the memory, what does the model expect the uncertain part of the state
              to be? A small network reads <M math="h_t" /> and emits a mean{" "}
              <M math="\mu_p" /> and a standard deviation <M math="\sigma_p" /> per dimension.
              This is <M math="F\hat{x}" /> and <M math="FPF^\top + Q" /> rolled into one
              forward pass — a prediction and a confidence, both learned. And{" "}
              <M math="\sigma_p" /> is the learned <M math="Q" />: not a constant, but something
              the network can make large in states it has found unpredictable and small in
              states it has found easy.
            </Term>
            <Term symbol="q(z_t | h_t, o_t)" name="the posterior — correct, with the sensor">
              The same question, but the network also gets to see this step&rsquo;s reading. It
              emits <M math="\mu_q, \sigma_q" />, and this is the distribution{" "}
              <M math="z_t" /> is actually drawn from while a reading is available. It is the
              Kalman update — but where the filter computed the gain from{" "}
              <M math="P^-" /> and <M math="R" />, this network has the weighting baked into its
              weights. Nobody tells it how far to move toward the sensor. It learns a function
              that lands in a good place.
            </Term>
            <Term symbol="dec(h_t, z_t)" name="the decoder">
              Renders the latent state back into sensor space — here, a bob position; in PlaNet,
              a reconstructed image. Two reasons it exists. Training needs it: the only
              supervision available is &ldquo;did the state explain what we saw?&rdquo;. And it
              makes the belief <em>visible</em>, which is the only reason the amber cloud in
              Figure 5 can be drawn at all. <M math="z" /> itself lives in four meaningless
              dimensions; the decoder is the lens.
            </Term>
          </dl>

          <RssmGraph />

          <p>
            The correspondence to section 3 is not a loose analogy — it is line by line:
          </p>

          <Code>{rssmLoop}</Code>

          <p>
            Two differences matter. The gain has become opaque: you cannot read a number off
            this model and say &ldquo;it trusted the sensor 41% this step&rdquo;, because the
            trade-off lives in the posterior network&rsquo;s weights rather than in an
            expression. And uncertainty is now represented twice over — once as{" "}
            <M math="\sigma" /> inside each sample&rsquo;s distribution, and once as the spread
            across independently-rolled samples. Figure 5 draws the second kind. A Kalman filter
            has only the first.
          </p>

          <Check
            n={3}
            question={<>Why not drop h and let z carry the whole state — a plain state-space model?</>}
          >
            <p>
              Because the model would forget. Every step would resample{" "}
              <M math="z" /> from a distribution conditioned on the previous sample, so the noise
              compounds and nothing survives more than a handful of steps; PlaNet reports exactly
              this, and it is the experiment that motivates the split. The mirror failure —
              dropping <M math="z" /> and keeping only <M math="h" /> — gives you a model that
              remembers perfectly and cannot represent doubt: switch the sensor off and it
              reports one crisp future with no way to say how much to believe it. You need both
              because you need memory <em>and</em> humility, and no single vector does both.
            </p>
          </Check>
        </Section>

        {/* ------------------------------------------------------------- 7 */}

        <Section id="pendulum" title="7 · The pendulum" minutes={4}>
          <p>
            So: a pendulum, driven by a motor, watched through a sensor that reports the
            bob&rsquo;s position with σ = {rssmConfig.sensorSigma} bob radii of Gaussian noise.
            Angular velocity is never observed — the pendulum&rsquo;s version of the train&rsquo;s
            speed — and the dynamics are genuinely nonlinear, so this is a problem the plain
            linear filter of sections 2 to 4 cannot be pointed at without modification.
          </p>
          <p>
            The model is small: a {rssmConfig.hDim}-unit GRU, a {rssmConfig.zDim}-dimensional
            stochastic state, {Math.round(9570 / 1000)}k parameters all told, trained for 4,000
            Adam steps on a CPU. The weights ship with this page and every step of inference
            below runs in your browser. {rssmConfig.particles} copies of the state are carried in
            parallel, each with its own memory and its own draws, and the cloud of their decoded
            positions <em>is</em> the belief.
          </p>

          <PendulumLab />

          <p>
            With the sensor on, you are watching a Kalman loop in a clear-cut case: the cloud
            sits tight on the bob, the readings scatter around it, and the model is visibly
            better-informed than any single reading. The thing to notice is that the cloud is{" "}
            <em>tighter than the scatter of the grey rings</em>. That is the same
            narrower-than-both-parents effect as Figure 1, and the measurement in Figure 6 puts
            a number on it.
          </p>
          <p>
            Switch the sensor off and the correction stops. Each sample now draws{" "}
            <M math="z" /> from its own prior, the samples disagree slightly, the disagreements
            compound through the GRU, and the cloud stretches out — mostly{" "}
            <em>along the arc of the swing</em>, because the uncertainty the model has is
            overwhelmingly about <em>phase</em>, not radius. It knows the bob is on the circle. It
            is becoming unsure where on the circle. That is a four-dimensional latent space
            telling you, through the decoder, something true about the physics nobody put in it.
          </p>
          <p>
            Then switch it back on, and the cloud collapses within a step or two while the
            surprise bar spikes. Surprise here is{" "}
            <M math="\mathrm{KL}(q \,\|\, p)" />, the number of nats by which the reading moved
            the belief — the innovation&rsquo;s learned cousin. Measured over{" "}
            {rssmConfig.episodes} episodes, it averages {filtering.klMean.toFixed(2)} nats during
            steady filtering and {recovery.klFirstReading.toFixed(1)} nats on the first reading
            after a {rssmConfig.blindLen}-step blackout: a{" "}
            {(recovery.klFirstReading / recovery.klFilteringMean).toFixed(1)}-fold spike, which
            is this model&rsquo;s version of the gain jumping to nearly 1 in Figure 3.
          </p>

          <Exercise
            n={2}
            title="Kick it while it is not looking"
            hint={
              <p>
                It carries on imagining the swing that <em>would</em> have happened. It has no
                way not to: the only evidence a kick happened is in the sensor, and the sensor is
                off. The cloud and the rod separate completely, often ending up on opposite sides
                of the circle. Turn the sensor back on and watch the surprise bar — a kicked
                pendulum produces a far larger spike than a {rssmConfig.blindLen}-step blackout
                alone, because the belief was not merely vague, it was confidently in the wrong
                place. This is the practical difference between high variance and high bias in a
                world model, and it is why planning in imagination is only safe for short
                horizons.
              </p>
            }
          >
            <p>
              Pause, turn the sensor off, then hit <b>Kick it</b> a few times. Predict what the
              cloud does before you press Play. Then turn the sensor back on and watch the
              surprise.
            </p>
          </Exercise>

          <Exercise
            n={3}
            title="Find the state where the model is least sure"
            hint={
              <p>
                Near the top of the swing. At the bottom the bob is moving fast through a
                well-determined path and a small error in phase is a small error in position; at
                the top it is nearly stationary and a small error in <em>energy</em> decides
                whether it swings back or carries over the top. Those are two wildly different
                futures that look almost identical now, which is precisely the situation a
                stochastic state exists to represent and a deterministic one cannot.
              </p>
            }
          >
            <p>
              With the sensor off, use the torque slider to park the pendulum in different parts
              of its swing. Where does the cloud spread fastest — at the bottom, moving quickly,
              or near the top, barely moving?
            </p>
          </Exercise>
        </Section>

        {/* ------------------------------------------------------------- 8 */}

        <Section id="measured" title="8 · Measured against a filter that knows the physics" minutes={3}>
          <p>
            A world model that looks convincing in an animation is not evidence of anything, so
            here is the measurement. Over {rssmConfig.episodes} fresh episodes I ran three
            estimators on the same trajectories and scored them on distance from the true bob
            position:
          </p>
          <ul className="list-disc space-y-1.5 pl-5 text-[15px]">
            <li>
              <b>The raw reading.</b> Believe the sensor. Error{" "}
              {filtering.sensorRmse.toFixed(3)} bob radii, which is just{" "}
              <M math="\sigma\sqrt{2}" /> and acts as the do-nothing baseline.
            </li>
            <li>
              <b>The RSSM.</b> Mean of the {rssmConfig.particles} decoded samples. Error{" "}
              {filtering.rssmRmse.toFixed(3)}.
            </li>
            <li>
              <b>An extended Kalman filter.</b> Given the true equations of motion, the true
              torque, the true observation function and the true sensor variance — everything
              the RSSM had to learn. Error {filtering.ekfRmse.toFixed(3)}.
            </li>
          </ul>

          <RssmResults />

          <p>
            Two honest conclusions. The RSSM halves the sensor&rsquo;s noise
            ({filtering.sensorRmse.toFixed(3)} → {filtering.rssmRmse.toFixed(3)}, a factor of{" "}
            {(filtering.sensorRmse / filtering.rssmRmse).toFixed(2)}) having been told nothing
            about gravity, damping, torque, or how noisy the sensor is. It worked all of that out
            from 4,000 gradient steps on sequences of numbers. That is the case for learning the
            filter.
          </p>
          <p>
            And the EKF halves it again — {filtering.ekfRmse.toFixed(3)} against{" "}
            {filtering.rssmRmse.toFixed(3)}, a factor of{" "}
            {(filtering.rssmRmse / filtering.ekfRmse).toFixed(2)}. On a problem where you can
            write the physics down, writing the physics down is worth about 2× over learning it
            from scratch with ten thousand parameters, and anybody who tells you otherwise is
            selling something. The RSSM&rsquo;s case is not that it beats a correctly-specified
            filter. It is that it still works when there is nothing to specify — when the
            observation is an image and the state is whatever the network decides it is.
          </p>
          <p>
            The right-hand panel is the blackout, and it holds the result I find most
            interesting. The RSSM&rsquo;s error grows from{" "}
            {blindStart.rssmErr.toFixed(2)} to {blindEnd.rssmErr.toFixed(2)} over{" "}
            {blindEnd.stepsBlind} blind steps ({seconds(blindEnd.stepsBlind).toFixed(0)} s), and
            its <em>belief spread</em> grows alongside it, staying at roughly{" "}
            {spreadRatio.toFixed(1)}× the error the whole way. So the cloud is a usable estimate
            of its own error — slightly pessimistic, which is the right direction to be wrong in.
            That is calibration nobody asked for directly: the loss never contains a term saying
            &ldquo;be uncertain in proportion to how wrong you are&rdquo;. It falls out of
            maximising a lower bound on the likelihood, which is the next section.
          </p>
          <p>
            The EKF, meanwhile, barely drifts at all over the same {blindEnd.stepsBlind} steps
            ({blindEnd.ekfErr.toFixed(2)}), because dead reckoning on exact physics with
            essentially no process noise is simply very good. Its covariance does grow — the
            trace goes from {blindStart.ekfTrace.toFixed(2)} to{" "}
            {blindEnd.ekfTrace.toFixed(1)} — so it <em>reports</em> the uncertainty even where it
            does not need it. That gap, between what it reports and what it needs, is the price
            of linearising a model you know exactly; the RSSM&rsquo;s gap runs the other way.
          </p>

          <Note title="What this does not measure.">
            One pendulum, one noise level, one architecture, one set of weights. No seeds over
            training runs, so the {filtering.rssmRmse.toFixed(3)} is this model rather than a
            confidence interval over models of this size. The EKF was given a small process
            noise to stay numerically healthy, which flatters it slightly on the blackout curve.
            And the sensor noise is Gaussian, independent across steps, with no outliers —
            exactly the case the Kalman filter is optimal for and nothing like a camera.
          </Note>
        </Section>

        {/* ------------------------------------------------------------- 9 */}

        <Section id="training" title="9 · How it was trained: the ELBO and free nats" minutes={3}>
          <p>
            Nothing above says how the posterior learns its gain. The answer is a variational
            bound — the same one behind every VAE — and it has exactly two terms:
          </p>

          <Formula math="\mathcal{L} = \sum_t \underbrace{\frac{\lVert o_t - \hat{o}_t\rVert^2}{2\sigma^2}}_{\text{explain what you saw}} + \underbrace{\max\!\big(0.6,\ \mathrm{KL}\big(q(z_t|h_t,o_t) \,\|\, p(z_t|h_t)\big)\big)}_{\text{and be predictable}}" />

          <p>
            The first term is reconstruction: decode the state and compare it to the reading.
            Minimising it alone gives a model that is excellent at describing the present and
            cannot predict anything, because nothing ever asked the prior to be right.
          </p>
          <p>
            The second term is where the predicting gets learned, and it is worth being careful
            about which way it pulls. <M math="\mathrm{KL}(q \,\|\, p)" /> is the cost in nats of
            the posterior disagreeing with the prior. Penalising it pushes the prior toward the
            posterior: whatever the model concludes after seeing the reading, it should have been
            able to guess beforehand. <em>That is the entire training signal for the
            dynamics.</em> There is no separate prediction loss. Train the prior to agree with a
            posterior that has seen the evidence, and you get a model that can imagine, because
            imagining is just the prior with nothing to correct it.
          </p>
          <p>
            The <M math="\max(0.6, \cdot)" /> is the practical detail that makes it train:{" "}
            <em>free nats</em>, from{" "}
            <Ref href="https://arxiv.org/abs/1606.04934">Kingma et al. (2016)</Ref> and used
            throughout PlaNet. Below 0.6 nats per step the KL stops being penalised at all. Its
            job is to stop posterior collapse — the failure where the cheapest way to pay no KL
            is for the posterior to become the prior, ignore the observation entirely, and let
            the decoder reconstruct from <M math="h" /> alone. You end up with a deterministic
            model wearing a probabilistic costume. Measured here, the filtering KL settles at{" "}
            {filtering.klMean.toFixed(2)} nats — comfortably above the 0.6 floor, so the latent
            state is genuinely carrying information the memory does not already have, but not so
            far above it that the floor is doing nothing.
          </p>

          <Derivation title="Where the two terms come from" kind="Sketch">
            <p>
              You want to maximise{" "}
              <M math="\log p(o_{1:T} \mid a_{1:T})" />, which needs an integral over all latent
              trajectories that nobody can do. Introduce an approximate posterior{" "}
              <M math="q(z_{1:T} \mid o_{1:T}, a_{1:T})" />, apply Jensen&rsquo;s inequality, and
              what comes out is the evidence lower bound:
            </p>
            <Formula math="\log p(o_{1:T}) \;\geq\; \sum_t \Big[ \mathbb{E}_q\big[\log p(o_t \mid h_t, z_t)\big] - \mathrm{KL}\big(q(z_t\mid h_t,o_t)\,\|\,p(z_t\mid h_t)\big)\Big]" />
            <p>
              Negate it to get a loss. With a Gaussian decoder of fixed variance the first
              expectation becomes the squared error over <M math="2\sigma^2" />, and the second
              term is the KL as written. So the two halves of the loss are not design choices —
              they are what the bound contains. The only additions are the free-nats floor and,
              in the full PlaNet, a reward head and latent overshooting.
            </p>
            <p>
              For the same bound derived from scratch on a smaller problem, the{" "}
              <Link
                href="/blog/vgae-graph-generation"
                className="underline decoration-stone-300 underline-offset-4 hover:decoration-stone-500"
              >
                variational graph autoencoder post
              </Link>{" "}
              does the algebra on graphs instead of sequences.
            </p>
          </Derivation>

          <p>The training setup the weights came from, for the record:</p>
          <ul className="list-disc space-y-1.5 pl-5 text-[15px]">
            <li>
              <b>Data.</b> Freshly simulated pendulum runs, 50 steps of{" "}
              {rssmConfig.dt} s, random starting angle and spin, random motor torque, Gaussian
              sensor noise σ = {rssmConfig.sensorSigma}.
            </li>
            <li>
              <b>Blackouts during training.</b> A quarter of readings dropped at random, plus
              long gaps of 8 to 30 steps. This is the part that matters most. A model trained
              with the sensor always on has no reason to make its prior good, because the
              posterior is always available to clean up after it. Dropping the sensor for 20
              steps at a time makes the prior the only thing standing between the model and a
              large reconstruction loss.
            </li>
            <li>
              <b>Size.</b> {rssmConfig.hDim}-unit GRU, {rssmConfig.zDim}-dimensional stochastic
              state, 48-unit hidden layers in the heads and the decoder, 9,570 parameters, 4,000
              Adam steps on a CPU.
            </li>
          </ul>

          <Check
            n={4}
            question={<>Why does the KL penalty make the model able to imagine, rather than just regularising it?</>}
          >
            <p>
              Because imagining <em>is</em> running the prior. When the sensor is off there is no
              posterior to draw from, so <M math="z" /> comes from{" "}
              <M math="p(z \mid h)" /> and the quality of the rollout is exactly the quality of
              the prior. The KL term is the only thing in the loss that ever tells the prior it
              was wrong — it says &ldquo;you should have expected what the posterior concluded&rdquo;.
              Delete it and the prior receives no gradient toward being accurate at all; the
              model still reconstructs beautifully with the sensor on and produces nonsense the
              moment it has to predict. It is a regulariser in form and a dynamics loss in
              function.
            </p>
          </Check>
        </Section>

        {/* ------------------------------------------------------------ 10 */}

        <Section id="sidebyside" title="10 · Side by side" minutes={2}>
          <p>
            Every row below is the same idea twice: once as an equation someone wrote, once as a
            function somebody&rsquo;s gradients found.
          </p>

          <div className="not-prose overflow-hidden rounded-xl border border-stone-200">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-stone-200 bg-stone-50">
                  <th className="px-3 py-2 text-[11px] font-semibold tracking-[0.1em] text-stone-500 uppercase">
                    The idea
                  </th>
                  <th className="px-3 py-2 text-[11px] font-semibold tracking-[0.1em] text-stone-500 uppercase">
                    Kalman filter
                  </th>
                  <th className="px-3 py-2 text-[11px] font-semibold tracking-[0.1em] text-stone-500 uppercase">
                    RSSM
                  </th>
                </tr>
              </thead>
              <tbody className="text-stone-700">
                {[
                  ["Predict", "x̂⁻ = F x̂, a matrix you wrote", "prior p(z | h), a network that learned it"],
                  ["Correct", "x̂ = x̂⁻ + K(z − H x̂⁻)", "posterior q(z | h, o), weighting baked into weights"],
                  ["How much to trust the sensor", "the gain K, computed from P⁻ and R", "learned, and not readable as a number"],
                  ["Uncertainty", "the covariance P, exactly propagated", "σ of z, plus the spread across samples"],
                  ["Surprise", "the innovation z − H x̂⁻", "KL(q ‖ p), in nats"],
                  ["Memory", "the state is sufficient by assumption", "the deterministic h carries long-range context"],
                  ["Observation model", "H, a matrix from state to sensor", "a decoder network, and it can emit pixels"],
                  ["Where the model comes from", "you write F, H, Q, R by hand", "maximise the ELBO on logged sequences"],
                  ["Optimality", "provably optimal when its assumptions hold", "no guarantee whatsoever"],
                  ["Works when", "you can write the physics down", "you cannot"],
                ].map(([idea, k, r]) => (
                  <tr key={idea} className="border-b border-stone-100 last:border-0">
                    <td className="px-3 py-2.5 font-medium text-stone-900">{idea}</td>
                    <td className="px-3 py-2.5">{k}</td>
                    <td className="px-3 py-2.5">{r}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p>
            The row I keep coming back to is the last one. These are not competing methods. They
            are the same method under two different assumptions about how much you know before
            you start, and the whole history between them — EKF, UKF, particle filters,{" "}
            <Ref href="https://arxiv.org/abs/1511.05121">deep Kalman filters</Ref>,{" "}
            <Ref href="https://arxiv.org/abs/1605.07148">backprop KF</Ref>,{" "}
            <Ref href="https://arxiv.org/abs/1710.05741">Kalman VAEs</Ref>, RSSMs — is a slow
            walk along the axis of handing over one more box to be learned.
          </p>
        </Section>

        {/* ------------------------------------------------------------ 11 */}

        <Section id="conclusion" title="11 · Conclusion" minutes={2}>
          <p>
            If you keep four things from this post, make them these.
          </p>
          <p>
            <b>A belief is a mean and a spread, and the spread is the useful half.</b> Predicting
            widens it; correcting narrows it. Every variable in the Kalman filter is in service of
            getting that arithmetic right, and the two you will spend your time on —{" "}
            <M math="Q" /> and <M math="R" /> — are both confessions: one that your model is
            incomplete, one that your sensor is not the truth.
          </p>
          <p>
            <b>The gain is a ratio of ignorances, not a hyperparameter.</b>{" "}
            <M math="K = P^-/(P^- + R)" />. Once you have said how wrong each side usually is,
            there is nothing left to tune, and the optimal answer is forced. An RSSM gives that
            up: it has to learn the trade-off, it learns it only for the states it was trained
            on, and you cannot read it off afterwards.
          </p>
          <p>
            <b>Prior and posterior are the same question asked before and after looking.</b> That
            is the sentence I wish I had been given first. Prior: what the memory expects.
            Posterior: what the memory expects once the reading is in. Predict and correct. Shut
            your eyes, open your eyes. Two names for one gap, and every filter in this post is a
            way of closing it.
          </p>
          <p>
            <b>Imagination is just filtering with the correction removed.</b> This is the part
            that pays, and it is why Dreamer-style agents can train a policy inside a model at
            all: the same loop that tracks a pendulum also rolls it forward with no sensor
            attached. Figure 5 is both modes of the same network, one button apart. The price is
            visible in the same figure — thirty blind steps took the error from{" "}
            {blindStart.rssmErr.toFixed(2)} to {blindEnd.rssmErr.toFixed(2)} — and it is why
            those agents imagine in short bursts and then look again.
          </p>
          <p>
            The uncomfortable result is the one in section 8: told the physics, a sixty-year-old
            filter is twice as accurate as the learned model on the same data. That ought to be
            uncomfortable. The learned model&rsquo;s justification was never accuracy on a
            problem with known equations — it is that the moment the observation becomes an
            image, <M math="H" /> stops existing and the comparison stops being available.
            Learning the filter is what you do when you have run out of things to write down.
          </p>
        </Section>

        {/* ------------------------------------------------------------ 12 */}

        <Section id="references" title="12 · References" minutes={1}>
          <h3 className="pt-1 text-base font-medium text-stone-900">The filter</h3>
          <ul className="list-disc space-y-2 pl-5 text-sm">
            <li>
              <Ref href="https://doi.org/10.1115/1.3662552">Kálmán (1960)</Ref>, &ldquo;A New
              Approach to Linear Filtering and Prediction Problems&rdquo;,{" "}
              <em>Journal of Basic Engineering</em> 82(1), 35. The original.
            </li>
            <li>
              <Ref href="https://www.cs.unc.edu/~welch/kalman/">Welch &amp; Bishop</Ref>,
              &ldquo;An Introduction to the Kalman Filter&rdquo;, UNC TR 95-041. The standard
              short introduction, and the source of the notation used here.
            </li>
            <li>
              <Ref href="https://www.bzarg.com/p/how-a-kalman-filter-works-in-pictures/">
                Babb, &ldquo;How a Kalman Filter Works, in Pictures&rdquo;
              </Ref>
              . The best purely visual explanation of the Gaussian product I know of, and the one
              Figure 1 is in debt to.
            </li>
            <li>
              <Ref href="https://github.com/rlabbe/Kalman-and-Bayesian-Filters-in-Python">
                Labbe, <em>Kalman and Bayesian Filters in Python</em>
              </Ref>
              . A whole book of runnable notebooks; the chapter on tuning{" "}
              <M math="Q" /> is worth it on its own.
            </li>
            <li>
              <Ref href="https://doi.org/10.1117/12.280797">Julier &amp; Uhlmann (1997)</Ref>,
              the unscented transform, and{" "}
              <Ref href="https://doi.org/10.1049/ip-f-2.1993.0015">
                Gordon, Salmond &amp; Smith (1993)
              </Ref>
              , the bootstrap particle filter. The two standard escapes from linearity and from
              Gaussians respectively.
            </li>
          </ul>

          <h3 className="pt-2 text-base font-medium text-stone-900">The learned version</h3>
          <ul className="list-disc space-y-2 pl-5 text-sm">
            <li>
              <Ref href="https://arxiv.org/abs/1811.04551">Hafner et al. (2019)</Ref>,
              &ldquo;Learning Latent Dynamics for Planning from Pixels&rdquo; (PlaNet). The RSSM
              as used here — including the deterministic/stochastic split and the free-nats
              trick. The pendulum model in Figure 5 is a simplification of it: a 2-D position
              instead of an image, and no reward head or planner.
            </li>
            <li>
              <Ref href="https://arxiv.org/abs/1912.01603">Hafner et al. (2020)</Ref>,
              &ldquo;Dream to Control&rdquo; (Dreamer), then{" "}
              <Ref href="https://arxiv.org/abs/2010.02193">DreamerV2</Ref> and{" "}
              <Ref href="https://arxiv.org/abs/2301.04104">DreamerV3</Ref>. Learning a policy
              entirely inside the imagination of such a model, and the engineering that made it
              work across domains without retuning.
            </li>
            <li>
              <Ref href="https://arxiv.org/abs/1312.6114">Kingma &amp; Welling (2014)</Ref>, the
              VAE, and{" "}
              <Ref href="https://arxiv.org/abs/1606.04934">Kingma et al. (2016)</Ref>, where free
              bits — free nats here — come from.
            </li>
            <li>
              <Ref href="https://arxiv.org/abs/1506.02216">Chung et al. (2015)</Ref>, the
              variational RNN; <Ref href="https://arxiv.org/abs/1511.05121">
                Krishnan et al. (2015)
              </Ref>
              , deep Kalman filters; and{" "}
              <Ref href="https://arxiv.org/abs/1605.06432">Karl et al. (2017)</Ref>, deep
              variational Bayes filters. Three earlier points on the same road.
            </li>
            <li>
              <Ref href="https://arxiv.org/abs/1605.07148">Haarnoja et al. (2016)</Ref>, backprop
              KF; <Ref href="https://arxiv.org/abs/1710.05741">Fraccaro et al. (2017)</Ref>, the
              Kalman VAE; and{" "}
              <Ref href="https://arxiv.org/abs/1905.07357">Becker et al. (2019)</Ref>, recurrent
              Kalman networks. The middle of the road: keep the exact Gaussian update, learn only
              what feeds it.
            </li>
            <li>
              On this site:{" "}
              <Link
                href="/blog/vgae-graph-generation"
                className="underline decoration-stone-300 underline-offset-4 hover:decoration-stone-500"
              >
                Variational Graph Autoencoders
              </Link>{" "}
              for the same ELBO on a smaller problem, and{" "}
              <Link
                href="/blog/energy-based-models"
                className="underline decoration-stone-300 underline-offset-4 hover:decoration-stone-500"
              >
                Energy-Based Models and Langevin Dynamics
              </Link>{" "}
              for the other way of carrying a belief you cannot write down — a cloud of samples
              instead of a mean and a covariance.
            </li>
          </ul>

          <p className="pt-2 text-sm text-stone-500">
            Figures 1 to 3 compute the Kalman filter in the browser from{" "}
            <code className="font-mono text-[13px]">lib/kalman-lab/</code>. Figures 4 to 6 use
            the trained RSSM in <code className="font-mono text-[13px]">lib/rssm-lab/</code>,
            whose {rssmConfig.hDim}-unit GRU and {rssmConfig.zDim}-dimensional stochastic state
            were fitted offline; Figure 5 runs its inference live, and the numbers in Figure 6
            and in section 8 come from{" "}
            <code className="font-mono text-[13px]">scripts/rssm-lab/evaluate.mjs</code> over{" "}
            {rssmConfig.episodes} episodes. Re-running that script moves the figures and this
            prose together.
          </p>
        </Section>

        <footer className="mt-12 border-t border-stone-200 pt-6">
          <Link
            href="/blog"
            className="text-sm text-stone-600 underline decoration-stone-300 underline-offset-4 hover:text-stone-900"
          >
            ← All posts
          </Link>
        </footer>
      </article>
    </>
  );
}
