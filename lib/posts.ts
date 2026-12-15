// Edit this list to add or update blog posts. Newest first.
export type Post = {
  slug: string;
  title: string;
  date: string; // ISO date, e.g. "2026-11-26"
  readingTime: string;
  summary: string;
  tags: string[];
};

export const posts: Post[] = [
  {
    slug: "rssm-kalman-filter",
    title: "The Kalman Filter and the RSSM: Predict, Then Correct",
    date: "2026-12-15",
    readingTime: "36 min read",
    summary:
      "A belief is a mean and a spread, and every filter worth the name does the same two things to it: predict, which moves it and widens it, then correct, which pulls it toward the sensor and narrows it. This is that loop twice over \u2014 first the Kalman filter, slowly, with every variable named in plain words and a train tracked through a radar that cannot see its speed; then a recurrent state-space model, the learned world model behind PlaNet and Dreamer, doing the same thing on a pendulum through a bad sensor. Six interactive figures, a 9,570-parameter model running its own inference in your browser, and the uncomfortable measurement: told the physics, the sixty-year-old filter is still twice as accurate.",
    tags: ["State-space models", "World models", "Deep learning"],
  },
  {
    slug: "dead-ends-secure-exploration",
    title: "Dead-Ends and Secure Exploration: Capping What Exploration May Try",
    date: "2026-12-10",
    readingTime: "29 min read",
    summary:
      "Some states decide your fate and then make you keep playing. An agent that walks off a ledge in Montezuma's Revenge is already finished, but it goes on acting for an unknown number of uninformative steps before the environment admits it — and when such states are everywhere and the reward is far away, exploration fails exponentially before learning has even begun. This is a tutorial on Fatemi et al.'s ICML 2019 paper: the bridge effect, the security property an exploration policy ought to have, and the one trick — an undiscounted auxiliary MDP paying −1 for dying — that turns an unknowable condition into a value function you can learn. With six figures that compute their own mathematics exactly in your browser, and no experiment to run.",
    tags: ["Reinforcement learning", "Exploration", "Paper tutorial"],
  },
  {
    slug: "simulated-annealing",
    title: "Simulated Annealing: Accepting a Worse Answer on Purpose",
    date: "2026-12-08",
    readingTime: "26 min read",
    summary:
      "Greedy search stops at the first local minimum and no amount of extra compute moves it. The fix is one line long: sometimes accept a worse state, with a probability that depends on how much worse and on a temperature you lower as you go. This is a self-study tour of the Metropolis rule and simulated annealing \u2014 where the acceptance rule comes from, why it never needs the partition function, and what the temperature is actually doing \u2014 with seven figures that compute their own mathematics live in your browser, a travelling-salesman experiment measured against tours proved optimal, and the places the same Boltzmann distribution turns up in language models.",
    tags: ["Optimisation", "Sampling", "LLMs"],
  },
  {
    slug: "energy-based-models",
    title: "Energy-Based Models and Langevin Dynamics: Sampling by Rolling Downhill in the Rain",
    date: "2026-12-03",
    readingTime: "28 min read",
    summary:
      "An energy function scores how plausible something is, and that score alone defines a probability distribution — one you can never evaluate, only compare. This is a self-study tour of energy-based models and of Langevin dynamics, the trick that turns an energy gradient into samples: roll downhill, but add noise at every step so you explore the landscape instead of falling to the bottom of it. With five figures that compute their mathematics live in your browser — including an EBM you train yourself and watch carve its own wells — and a 90k-parameter energy model trained on MNIST for the post, reported with its controls and its failures.",
    tags: ["Generative models", "Sampling", "Deep learning"],
  },
  {
    slug: "vgae-graph-generation",
    title:
      "Variational Graph Autoencoders: Generating Graphs to Order",
    date: "2026-11-27",
    readingTime: "16 min read",
    summary:
      "Working through the conditional variational graph autoencoder from ALTEGRAD lab 6, by actually building it: three families of random graphs, a model you can ask for a given density and triangle count, and the one hyperparameter that decides whether it beats a coin flip. With five interactive figures built on NetworkX and a model trained for the post.",
    tags: ["Graph neural networks", "Generative models", "Deep learning"],
  },
  {
    slug: "looped-attention",
    title: "Looped Attention: Running One Transformer Block Many Times",
    date: "2026-11-26",
    readingTime: "12 min read",
    summary:
      "What happens when you stop stacking new layers and instead feed a transformer block its own output, again and again? A tour of looped transformers: the idea, the maths, the tricks that make them train, and why they are so good at algorithmic reasoning. With four interactive figures, including a small weight-tied transformer you can type a sentence into and watch go round the loop.",
    tags: ["Transformers", "Reasoning", "Deep learning"],
  },
];

export function formatDate(iso: string) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}
