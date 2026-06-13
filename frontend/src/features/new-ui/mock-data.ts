export type MockBranch = {
  id: number;
  path: string;
  parentBranchId: number | null;
  /** Assistant message id in the parent branch where this fork originated. */
  forkSourceMessageId: string | null;
  title: string;
};

export type MockMessage = {
  id: string;
  branchId: number;
  role: "user" | "assistant";
  content: string;
};

export const MOCK_BRANCHES: readonly MockBranch[] = [
  {
    id: 1,
    path: "root",
    parentBranchId: null,
    forkSourceMessageId: null,
    title: "Root",
  },
  {
    id: 2,
    path: "root.a",
    parentBranchId: 1,
    forkSourceMessageId: "1-2",
    title: "Fork A",
  },
  {
    id: 3,
    path: "root.b",
    parentBranchId: 1,
    forkSourceMessageId: "1-2",
    title: "Fork B",
  },
  {
    id: 4,
    path: "root.a.1",
    parentBranchId: 2,
    forkSourceMessageId: "2-2",
    title: "Fork A.1",
  },
  {
    id: 5,
    path: "root.c",
    parentBranchId: 1,
    forkSourceMessageId: "1-4",
    title: "Fork C",
  },
] as const;

const longThreadMessages: MockMessage[] = [
  {
    id: "4-1",
    branchId: 4,
    role: "user",
    content: "Can you explain how gradient descent actually updates weights?",
  },
  {
    id: "4-2",
    branchId: 4,
    role: "assistant",
    content:
      "Gradient descent nudges each weight opposite the loss gradient, scaled by a learning rate. Think of rolling a ball down a hill — small steps when the slope is shallow, larger when it is steep (until you hit instability).",
  },
  {
    id: "4-3",
    branchId: 4,
    role: "user",
    content: "What happens if the learning rate is too high?",
  },
  {
    id: "4-4",
    branchId: 4,
    role: "assistant",
    content:
      "Oversized steps can overshoot minima and oscillate or diverge. You will see loss spike or NaNs. That is why schedules and adaptive optimizers exist.",
  },
  {
    id: "4-5",
    branchId: 4,
    role: "user",
    content: "Give me a one-line intuition for momentum.",
  },
  {
    id: "4-6",
    branchId: 4,
    role: "assistant",
    content:
      "Momentum keeps a running velocity so updates smooth noisy gradients and punch through flat regions.",
  },
  {
    id: "4-7",
    branchId: 4,
    role: "user",
    content: "How does this relate to branching conversations on a canvas?",
  },
  {
    id: "4-8",
    branchId: 4,
    role: "assistant",
    content:
      "Each detour is like exploring a different valley from the same ridge — you keep orientation by seeing sibling branches on the map while diving deep in one thread.",
  },
  {
    id: "4-9",
    branchId: 4,
    role: "user",
    content: "Perfect — scroll stress test message nine.",
  },
  {
    id: "4-10",
    branchId: 4,
    role: "assistant",
    content:
      "This branch has enough history to validate internal scrolling inside a fixed 360×480 chat card without resizing the canvas node.",
  },
];

export const SEED_MESSAGES: readonly MockMessage[] = [
  {
    id: "1-1",
    branchId: 1,
    role: "user",
    content:
      "Rephrase 'This is an ai chatbot generated for better communication and simpler work flows'",
  },
  {
    id: "1-2",
    branchId: 1,
    role: "assistant",
    content:
      "This AI chatbot has been developed to optimize communication and simplify work processes, ultimately leading to smoother operations.",
  },
  {
    id: "1-3",
    branchId: 1,
    role: "user",
    content: "Thank you :)",
  },
  {
    id: "1-4",
    branchId: 1,
    role: "assistant",
    content:
      "Happy to help! You can fork any assistant reply into a new branch thread when you want to explore a tangent.",
  },
  {
    id: "2-1",
    branchId: 2,
    role: "user",
    content: "What if we explore a tangent about optimizers instead?",
  },
  {
    id: "2-2",
    branchId: 2,
    role: "assistant",
    content:
      "Adam combines momentum and per-parameter scaling — a solid default when you are prototyping models locally.",
  },
  {
    id: "3-1",
    branchId: 3,
    role: "user",
    content: "Summarize the root thread in one sentence.",
  },
  {
    id: "3-2",
    branchId: 3,
    role: "assistant",
    content:
      "You asked for a clearer rewrite of an AI chatbot value prop, then thanked the assistant.",
  },
  {
    id: "5-1",
    branchId: 5,
    role: "user",
    content: "List three sibling forks visible from the canvas overview.",
  },
  {
    id: "5-2",
    branchId: 5,
    role: "assistant",
    content:
      "Fork A and Fork B share the same root reply; Fork C branches from a later assistant message.",
  },
  ...longThreadMessages,
] as const;

export function messagesByBranch(
  messages: readonly MockMessage[],
): Map<number, MockMessage[]> {
  const map = new Map<number, MockMessage[]>();
  for (const message of messages) {
    const list = map.get(message.branchId) ?? [];
    list.push(message);
    map.set(message.branchId, list);
  }
  return map;
}
