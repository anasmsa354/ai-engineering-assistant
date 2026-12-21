import type { LearnerState, Stage } from '@shared/schemas'
import type { IssueKind } from './simulateReview'

/**
 * Demo mode only. A written script, not AI.
 * It follows the same teaching steps as the real tutor: ask, listen, hint, try again, and never give the answer away.
 */
type Step = {
  stage: Stage
  concept: string
  ask: string
  chips: string[]
  /** Which answers show understanding. "any" is for questions with no wrong answer. */
  right: RegExp | 'any'
  /** Said when the answer is right, before the next question. */
  praise: string
  /** What the student has now shown they know. */
  shows?: string
  /** Common wrong answers and why they do not fit. */
  wrong?: [RegExp, string][]
  /** Used one after the other when the student is stuck. */
  hints: string[]
}

export type Script = { id: string; opening: string; gap: string; steps: Step[]; finish: string }

export type ScriptId = 'projection' | IssueKind

const FIX = 'When it looks right to you, check the drawing again.'

export const SCRIPTS: Record<ScriptId, Script> = {
  projection: {
    id: 'projection',
    opening: 'I’m struggling with orthographic projection.',
    gap: 'Moving measurements between views',
    steps: [
      {
        stage: 'understand',
        concept: 'Orthographic projection',
        ask: 'No problem, let’s figure it out together. Which part confuses you most: **what each view shows**, **where the views go**, or **moving measurements** from one view to another?',
        chips: ['What each view shows', 'Where the views go', 'Moving measurements'],
        right: 'any',
        praise: 'Thanks, that helps. That part rests on one idea: neighbouring views share a measurement.',
        hints: [],
      },
      {
        stage: 'diagnose',
        concept: 'What the front and side views share',
        ask: 'Before I explain anything, I’d like to hear how you see it. Think of a box. When you walk from its front round to its side, **which measurement still looks the same?**',
        chips: ['How tall it is', 'They look the same size', 'I don’t really know'],
        right: /\b(height|tall|high|vertical)/i,
        praise: 'Yes. You walked around it, but it did not get taller or shorter. So the front and side views share the **height**.',
        shows: 'The front and side views share the height',
        wrong: [
          [/same size|equal|identical|everything/i, 'If the two views were the same size, a long bookshelf would look just as long from its end. Picture that shelf: something changes when you walk to the end, and something stays.'],
          [/width|wide|length|long/i, 'Try that with a long bookshelf. From the front it is very long. Is it still that long when you stand at its end?'],
          [/depth|deep/i, 'Depth goes away from you when you face the front, so you can’t see it from there. Look for something you can see from both places.'],
        ],
        hints: [
          'That’s okay. Picture a cereal box on a table. Look at the front, then turn it to see the narrow side. The narrow side is less wide. What did not change?',
          'Let’s try a person instead. You take a photo from the front and one from the side, from the same distance. Shoulders look different. Which measurement would match in both photos?',
        ],
      },
      {
        stage: 'practice',
        concept: 'Where depth can be seen',
        ask: 'So the front view gives you the height for the side view. The side view also needs the **depth**, which means how far the object goes from front to back. Now look at the box **from straight above**. Which two measurements can you see?',
        chips: ['Width and depth', 'Height and width', 'Only the width'],
        right: /(width|wide|length).*(depth|deep|back)|(depth|deep|back).*(width|wide|length)/i,
        praise: 'Exactly. From above you see how wide it is and how far it goes back.',
        shows: 'The top view shows width and depth',
        wrong: [
          [/height|tall|high/i, 'Test it: from straight above, could you tell a short box from a tall one? So is height one of the two?'],
          [/only|just|width|wide|depth|deep/i, 'That’s one of the two, and it is right. The lid of a box is a flat shape with two sides. What does the other side measure?'],
        ],
        hints: [
          'Think of the lid of a shoebox. It is a rectangle, so it has two measurements. One runs left to right. Which way does the other one run?',
          'Imagine looking down at a parked car from a balcony. You can see how wide it is, and how far it reaches from the front bumper to the back bumper. What did we call front to back?',
        ],
      },
      {
        stage: 'evaluate',
        concept: 'Moving depth to the side view',
        ask: 'Now put it together. When you draw a side view, **where would you get its depth from, and why?** Use your own words.',
        chips: ['From the top view, it shows front to back', 'From the front view', 'I would guess it'],
        right: /\b(top|above|plan)\b/i,
        praise: 'That’s the whole idea, and you said it yourself.',
        shows: 'Depth comes from the top view',
        wrong: [
          [/front/i, 'Look at the front of the box again. Could you tell from there how far back it goes? Which view did show you that?'],
          [/guess|estimate/i, 'A guess might look close, but there is a view on your sheet that already shows it exactly. Which one shows front to back?'],
        ],
        hints: ['You found two things: the front view shows height, and one other view shows width and depth. Which view was that?'],
      },
    ],
    finish:
      'Now it’s your turn. On your own sheet, pick **one corner** in the top view and work out how far back it is. Then find where that distance belongs in the side view. Drawing it is your part. I’m here if a corner surprises you.',
  },

  sideAlign: {
    id: 'sideAlign',
    opening: 'Help me understand this: Side view is not level with the front view.',
    gap: 'Why neighbouring views must line up',
    steps: [
      {
        stage: 'diagnose',
        concept: 'Placing the side view',
        ask: 'Let’s look at it together. When you drew the side view, **how did you decide how high on the page to put it?**',
        chips: ['I put it where there was space', 'I measured from the paper edge', 'I’m not sure'],
        right: 'any',
        praise: 'Thanks for telling me. Lots of people do it that way at first. The shape can be fine and still be hard to read if it sits at the wrong height.',
        hints: [],
      },
      {
        stage: 'explain',
        concept: 'Horizontal projection lines',
        ask: 'Imagine a long ruler lying flat across the page, touching the **top edge** of the front view. Slide your eyes along it to the side view. **What should the ruler touch there?**',
        chips: ['The top edge', 'The bottom edge', 'It doesn’t matter'],
        right: /\btop\b|highest|upper/i,
        praise: 'Right. It is the same edge of the same block, so it must be at the same level.',
        shows: 'The same edge sits at the same level in both views',
        wrong: [
          [/bottom|base|lower/i, 'That would mean the top of the block, seen from the front, is the bottom of it seen from the side. Can one edge be both?'],
          [/matter|anything|nothing/i, 'It matters to the reader. They only have flat pictures, so they follow lines across to match edges. Which edge would they expect to reach?'],
        ],
        hints: [
          'Put your phone upright on the table and look at it from the front, then from the side. The top of the phone is at one height above the table. Does that height change when you move?',
          'Think of two photos of the same person, hung next to each other so the floor is level. If your finger moves straight across from the top of the head, where should it land?',
        ],
      },
      {
        stage: 'evaluate',
        concept: 'Shared measurement',
        ask: 'So **which measurement do the front and side views share?**',
        chips: ['The height', 'The width', 'The depth'],
        right: /height|tall|high/i,
        praise: 'Yes, and that is why horizontal lines connect them.',
        shows: 'Front and side views share the height',
        wrong: [
          [/width|wide/i, 'Width runs left to right in the front view. When you move round to the side, that direction points away from you. Can you still see it?'],
          [/depth|deep/i, 'You see depth from the side, that part is true. But can you see it from the front? We need one that shows in both.'],
        ],
        hints: ['Your ruler was flat, and it linked two edges at the same level. What do we call how far an edge is above the table?'],
      },
    ],
    finish: `Now use your ruler idea on **your own drawing**. Try it at the top edge, the step and the base. Then move whatever needs moving. ${FIX}`,
  },

  depth: {
    id: 'depth',
    opening: 'Help me understand this: Depth does not agree between the top and side views.',
    gap: 'Where the width of the side view comes from',
    steps: [
      {
        stage: 'diagnose',
        concept: 'Size of the side view',
        ask: 'Good one to work on. When you drew the side view, **where did you get its size from left to right?**',
        chips: ['From the front view', 'I guessed from how it looked', 'From the top view'],
        right: 'any',
        praise: 'Okay, that tells me where to start.',
        hints: [],
      },
      {
        stage: 'explain',
        concept: 'Direction in the side view',
        ask: 'On paper, the side view runs from left to right. But think of the real block with you standing at its side. **Which direction of the block runs across your view?** Its height, its width or its depth?',
        chips: ['The depth', 'The width', 'I’m confused'],
        right: /depth|deep|front to back|back/i,
        praise: 'Yes. Left to right on the paper is front to back on the block.',
        shows: 'The side view shows depth from left to right',
        wrong: [
          [/width|wide/i, 'Width is what you see left to right from the front. You have walked round to the side now, so width points away from you. What runs across instead?'],
          [/height|tall/i, 'Height goes up and down in this view. We want the one that runs across.'],
        ],
        hints: [
          'Think of a bus. From the front you see how wide it is. Walk to its side and you see how far it goes from front to back. What is that measurement called?',
          'Hold a book with the cover facing you, then turn it to look at the spine. What you see from left to right is now how thick the book is, from its front cover to its back cover. Which measurement is that?',
        ],
      },
      {
        stage: 'practice',
        concept: 'Finding the same measurement twice',
        ask: 'Now look at your sheet. **Which other view already shows that same measurement?**',
        chips: ['The top view', 'The front view', 'None of them'],
        right: /\b(top|plan|above)\b/i,
        praise: 'Right. The same depth appears in two places, so the two must be the same size.',
        shows: 'Depth also appears in the top view',
        wrong: [
          [/front/i, 'From the front, could you tell if the block goes back 10 mm or 100 mm? Try the remaining view.'],
          [/none|no\b/i, 'There is one. From where would you have to look to see both how wide and how deep the block is?'],
        ],
        hints: ['You have three views. The front one hides depth completely. One of them looks straight down at the block. What does it show?'],
      },
      {
        stage: 'evaluate',
        concept: 'Comparing without calculating',
        ask: 'Last one. **How could you check that the two match,** using only drawing tools?',
        chips: ['Measure both with a ruler', 'Use dividers or a 45° line', 'Check if it looks right'],
        right: /ruler|measure|divider|compass|45|miter|mitre|project|transfer|scale|compare/i,
        praise: 'That works. Dividers and a 45° line do the same job, and you don’t have to read a number at all.',
        shows: 'Can compare depth between two views',
        wrong: [[/look|eye|see/i, 'Eyes are easily fooled, and that may be how this happened. What tool would tell you for sure?']],
        hints: ['You want to carry a length from one view to another without changing it. Which tool in your drawing set can hold a length?'],
      },
    ],
    finish: `Go to **your own drawing** and make that comparison. Then change the side view so the two agree. ${FIX}`,
  },

  lineType: {
    id: 'lineType',
    opening: 'Help me understand this: Line type of the step in the side view.',
    gap: 'When an edge counts as hidden',
    steps: [
      {
        stage: 'diagnose',
        concept: 'What the line stands for',
        ask: 'Let’s start with your thinking. That horizontal line in the side view: **which edge of the real block were you drawing?**',
        chips: ['The step on top of the base', 'The bottom of the block', 'I’m not sure'],
        right: /step|base|ledge|lower part|flat part/i,
        praise: 'Good, so the line itself belongs there. The step is real. The question is what kind of line it needs.',
        shows: 'The line stands for the step',
        wrong: [[/bottom|floor/i, 'The bottom of the block is the lowest edge of the view. This line is higher up. Look across to the front view at the same level. What changes there?']],
        hints: ['Look at the front view. The block has a tall part and a low part. What do you call the place where it drops from tall to low?'],
      },
      {
        stage: 'explain',
        concept: 'Looking from the left',
        ask: 'This view looks at the block **from the left**. Imagine crouching there with the block in front of you. **Which part of the block is closest to your eyes?**',
        chips: ['The tall part', 'The low part', 'The hole'],
        right: /tall|upright|vertical|wall|high/i,
        praise: 'Yes, the tall part is nearest.',
        shows: 'From the left, the tall part is in front',
        wrong: [[/low|hole|base|step/i, 'Check the front view: which side is the tall part on, left or right? You are standing on the left.']],
        hints: ['In the front view, put your finger on the left edge of the block. Is the part you are touching tall or low?'],
      },
      {
        stage: 'practice',
        concept: 'Visible or hidden',
        ask: 'So with the tall part right in front of you, **could you actually see the step behind it?**',
        chips: ['No, it is covered', 'Yes, I can see it', 'I’m not sure'],
        right: /\bno\b|can.?t|cannot|covered|behind|hidden|blocked|not see/i,
        praise: 'Exactly. The edge is there, but the tall part blocks it.',
        shows: 'The step is covered from the left',
        wrong: [[/yes|can see|visible/i, 'Try it with a thick book standing up, and a thin book lying flat behind it. From in front of the standing book, can you see the top of the flat one?']],
        hints: ['Stand a big box in front of a small box and look at the big one from the front, straight on. What can you see of the small one?'],
      },
      {
        stage: 'evaluate',
        concept: 'Line for a covered edge',
        ask: '**What does a drawing do with an edge that is there but can’t be seen from that side?**',
        chips: ['Shows it with a dashed line', 'Leaves it out', 'Draws it like any other edge'],
        right: /dash|hidden|broken|dotted/i,
        praise: 'Yes. That way the reader knows two things: the edge exists, and something is in front of it.',
        shows: 'Covered edges are drawn as hidden lines',
        wrong: [
          [/leave|out|skip|nothing/i, 'Then the reader would think there is no step at all. The drawing needs to say “it’s here, but covered”. How did you show the sides of the hole in this same view?'],
          [/same|like any|solid|normal|continuous/i, 'A continuous line says “you can see this from here”. You found that you can’t. How did you show the sides of the hole in this same view?'],
        ],
        hints: ['Look at the hole in the same view. You can’t see it from the left either. What kind of lines did you use there?'],
      },
    ],
    finish: `Look at that line on **your own drawing** again and decide what it should be. Then check every other line in the side view with the same question: could I see this from here? ${FIX}`,
  },

  holeMissing: {
    id: 'holeMissing',
    opening: 'Help me understand this: Hole may be missing a dimension.',
    gap: 'Which dimensions a hole needs',
    steps: [
      {
        stage: 'diagnose',
        concept: 'Size and position',
        ask: 'Imagine you work in a workshop. You have a block of metal, a drill and only this sheet. **What two things do you need to know to make the hole?**',
        chips: ['Where it goes and how big it is', 'Where it goes', 'Its colour and depth'],
        right: /(where|position|location|place|centre|center).*(big|size|diameter|radius|wide)|(big|size|diameter|radius|wide).*(where|position|location|place|centre|center)/i,
        praise: 'Yes. Every feature needs a **position** and a **size**.',
        shows: 'A feature needs a position and a size',
        wrong: [
          [/where|position|location|centre|center/i, 'That’s one of them. You now have the drill in the right place. What do you still have to choose before you press the button?'],
          [/big|size|diameter|radius/i, 'That’s one of them. You picked the right drill. Now where on the block do you put it?'],
        ],
        hints: ['Think of hanging a picture on a wall. You need to know where the nail goes. And what do you need to know about the nail?'],
      },
      {
        stage: 'practice',
        concept: 'Reading your own dimensions',
        ask: 'Now look at the hole on your sheet. **Which of those two can you already read?**',
        chips: ['The position', 'The size', 'Both'],
        right: /position|where|location|centre|center/i,
        praise: 'Right. Two dimensions lead to its centre. So the other one is what a reader would have to ask you for.',
        shows: 'Found which dimension is missing',
        wrong: [[/size|both|big|diameter/i, 'Look at the numbers around the top view. Follow the thin lines from each number. Do any of them run across the circle itself, or do they lead to its centre?']],
        hints: ['Pick one number near the circle and follow its thin lines. Do they stop at the sides of the circle, or at its middle?'],
      },
      {
        stage: 'evaluate',
        concept: 'How a round size is given',
        ask: 'Drills are sold by one measurement. For a full round hole, **would you give the radius or the diameter, and why?**',
        chips: ['Diameter, drills are sized that way', 'Radius', 'Either is fine'],
        right: /diameter|across/i,
        praise: 'Yes. And the sign **Ø** tells the reader that the number is a diameter.',
        shows: 'Full holes are given by diameter',
        wrong: [
          [/radius/i, 'Radius is used for rounded corners, where you only have part of a circle. Think about the label on a drill bit. Does it tell you half of its thickness or all of it?'],
          [/either|both|matter/i, 'Imagine the worker reads “10” and does not know which one you meant. How different would the two holes be? What does the label on a drill bit say?'],
        ],
        hints: ['Look at a bolt, a pipe or a drill bit in a shop. Is its size measured from the middle, or all the way across?'],
      },
    ],
    finish: `Go to **your own drawing** and measure the circle. The scale is on the sheet. Then add what is missing. ${FIX}`,
  },

  holeConflict: {
    id: 'holeConflict',
    opening: 'Help me understand this: Written hole size does not match the drawing.',
    gap: 'Checking a number against the scale',
    steps: [
      {
        stage: 'diagnose',
        concept: 'Where the number came from',
        ask: 'Well done for adding the size. **How did you find that number?**',
        chips: ['I measured from the centre', 'I guessed it', 'I measured across the circle'],
        right: 'any',
        praise: 'Thanks. Let’s see if the number and the circle tell the same story.',
        hints: [],
      },
      {
        stage: 'evaluate',
        concept: 'Diameter and scale',
        ask: 'The sheet has a grid of 10 mm squares and the scale is 1:1. **From where to where should you count to get the diameter?**',
        chips: ['From one side of the circle to the other', 'From the centre to the side', 'I’m not sure'],
        right: /side.*(side|other)|across|edge.*(edge|other)|whole|full/i,
        praise: 'Yes, all the way across, through the centre.',
        shows: 'Diameter runs across the whole circle',
        wrong: [[/centre|center|middle|half|radius/i, 'That gives you half of it. What is that measurement called? And what does the sign Ø stand for?']],
        hints: ['The word diameter comes from Greek for “measure across”. So where does it start, and where does it end?'],
      },
    ],
    finish: `Count it on **your own drawing** and compare it with the number you wrote. ${FIX}`,
  },

  topAlign: {
    id: 'topAlign',
    opening: 'Help me understand this: Top view is not in line with the front view.',
    gap: 'Why the front and top views line up',
    steps: [
      {
        stage: 'diagnose',
        concept: 'What the front and top views share',
        ask: 'Look at the block from the front, then lean over and look from above. **Which measurement can you see from both places?**',
        chips: ['The width', 'The height', 'I don’t know'],
        right: /width|wide|left to right|length/i,
        praise: 'Yes, the width is there both times.',
        shows: 'Front and top views share the width',
        wrong: [[/height|tall/i, 'From straight above, could you tell a tall block from a short one? Try the measurement that runs left to right.'], [/depth/i, 'You see depth from above, but not from the front. We need one that shows in both.']],
        hints: ['Hold a book in front of you, then tilt your head to look at it from above. Its left and right ends stay where they are. What lies between them?'],
      },
      {
        stage: 'evaluate',
        concept: 'Vertical projection lines',
        ask: 'So if you draw a line straight down from the **left edge** of the front view, **what should it reach in the top view?**',
        chips: ['The left edge', 'The centre', 'Anything'],
        right: /left|same edge/i,
        praise: 'Exactly. It is one edge, seen twice.',
        shows: 'Vertical lines join the same edges',
        wrong: [[/centre|center|middle|right|any/i, 'Then the left end of the block would be somewhere else when you look from above. Did the block move, or only you?']],
        hints: ['You moved your head, but the block did not move. Where is its left end when you look from above?'],
      },
    ],
    finish: `Try that with **your own drawing**, on the left and on the right. ${FIX}`,
  },

  frontHole: {
    id: 'frontHole',
    opening: 'Help me understand this: Hole seems to be missing from the front view.',
    gap: 'Showing features you cannot see',
    steps: [
      {
        stage: 'diagnose',
        concept: 'A hole seen from the front',
        ask: 'The top view shows a hole going down through the base. **If you look from the front, can you see it?**',
        chips: ['No, it is inside', 'Yes', 'I’m not sure'],
        right: /\bno\b|inside|can.?t|hidden|not/i,
        praise: 'Right, the front of the block is in the way.',
        shows: 'The hole is hidden from the front',
        wrong: [[/yes/i, 'Picture a cake with a hole pushed straight down into it. From the side, do you see the hole or the outside of the cake?']],
        hints: ['Push a pencil straight down into a sponge and pull it out. Now look at the sponge from the front. What do you see?'],
      },
      {
        stage: 'evaluate',
        concept: 'Showing what is hidden',
        ask: 'The reader still needs to know that it is there. **How do drawings show something real that is covered from that side?**',
        chips: ['With dashed lines', 'They leave it out', 'With normal lines'],
        right: /dash|hidden|broken|dotted/i,
        praise: 'Yes, with hidden lines.',
        shows: 'Covered features use hidden lines',
        wrong: [[/leave|out|nothing/i, 'Then someone who only looks at the front view would think the base is solid. What could you draw that says “it’s here, but inside”?'], [/normal|solid|same/i, 'A continuous line says “you can see this edge”. You said you can’t. What other line types do you know?']],
        hints: ['Look at the side view, where the same hole is also covered. What kind of lines are used for its sides?'],
      },
    ],
    finish: `On **your own drawing**, bring the two sides of the circle straight up into the front view, and decide what to draw there. ${FIX}`,
  },

  dims: {
    id: 'dims',
    opening: 'Help me understand this: Several sizes cannot be found.',
    gap: 'Finding out which dimensions are needed',
    steps: [
      {
        stage: 'diagnose',
        concept: 'Features of the block',
        ask: 'Let’s break the block into pieces, like toy bricks. **Which simple parts can you see in it?**',
        chips: ['A base, a tall part and a hole', 'One big block', 'I’m not sure'],
        right: /base|tall|two|hole|step/i,
        praise: 'Good. If you know each part, you can check them one at a time.',
        shows: 'Can split the block into parts',
        wrong: [[/one|big/i, 'If it were one block, the front view would be a plain rectangle. What cuts into that rectangle?']],
        hints: ['Look at the front view. It has the shape of a letter. Which two rectangles would you put together to make it?'],
      },
      {
        stage: 'evaluate',
        concept: 'Two questions for each part',
        ask: 'For each part there are two questions to ask. The first is “**how big is it?**”. **What is the second one?**',
        chips: ['Where is it?', 'What is it made of?', 'I don’t know'],
        right: /where|position|location|place/i,
        praise: 'Yes. Size and position.',
        shows: 'Each part needs a size and a position',
        wrong: [[/made|material|colou?r/i, 'That is useful for a real part, but it isn’t a dimension. If you had cut out each piece, what would you need to know to glue them together?']],
        hints: ['Imagine the hole. You know its size. You hold the drill over the block. What do you ask next?'],
      },
    ],
    finish: `Go through **your own drawing** part by part with those two questions. Write down each answer that you can’t find. ${FIX}`,
  },
}

/* ----------------------------------------------------------------- engine */

export type ScriptState = { id: ScriptId; step: number; stuck: number; known: string[]; done: boolean }
export type ScriptReply = { text: string; chips: string[]; learner: LearnerState }

const learner = (s: ScriptState): LearnerState => {
  const script = SCRIPTS[s.id]
  const step = script.steps[Math.min(s.step, script.steps.length - 1)]!
  return { stage: s.done ? 'complete' : step.stage, concept: step.concept, known: s.known, gap: s.done ? null : s.step === 0 ? null : script.gap }
}

export function startScript(id: ScriptId): { state: ScriptState; reply: ScriptReply } {
  const state: ScriptState = { id, step: 0, stuck: 0, known: [], done: false }
  const first = SCRIPTS[id].steps[0]!
  return { state, reply: { text: first.ask, chips: first.chips, learner: learner(state) } }
}

const WANTS_ANSWER = /\b(just|please)?\s*(tell|give|show)\b.*\b(answer|solution|number|result)|do it for me|solve (it|this)|draw it for me|what.?s the answer/i
const STUCK = /don.?t (really )?know|not sure|no idea|confus|\bidk\b|don.?t (really )?understand|help me|\bunsure\b/i

export function answerScript(s: ScriptState, input: string): { state: ScriptState; reply: ScriptReply } {
  const script = SCRIPTS[s.id]
  const step = script.steps[s.step]!
  const stay = (text: string, stuck = s.stuck) => {
    const state = { ...s, stuck }
    return { state, reply: { text, chips: step.chips, learner: learner(state) } }
  }

  if (s.done) {
    return { state: s, reply: { text: 'You have finished this demo conversation. The next step is yours: go back to the drawing and correct it.', chips: [], learner: learner(s) } }
  }
  if (WANTS_ANSWER.test(input)) {
    return stay(`I won’t give you the answer, because working it out is the part that makes it stick. But I can make the step smaller.\n\n${step.hints[0] ?? step.ask}`)
  }

  const stuckNow = step.right !== 'any' && STUCK.test(input)
  if (step.right === 'any' || (!stuckNow && step.right.test(input))) {
    const known = step.shows ? [...s.known, step.shows] : s.known
    const next = script.steps[s.step + 1]
    if (!next) {
      const state = { ...s, known, done: true, stuck: 0 }
      return { state, reply: { text: `${step.praise}\n\n${script.finish}`, chips: [], learner: learner(state) } }
    }
    const state = { ...s, known, step: s.step + 1, stuck: 0 }
    return { state, reply: { text: `${step.praise}\n\n${next.ask}`, chips: next.chips, learner: learner(state) } }
  }

  if (!stuckNow) {
    const reason = step.wrong?.find(([re]) => re.test(input))
    if (reason) return stay(reason[1], s.stuck)
  }
  const hint = step.hints[Math.min(s.stuck, step.hints.length - 1)] ?? step.ask
  const lead = stuckNow ? '' : 'I can’t follow that answer, because this demo uses a written script. Here is a hint to keep going.\n\n'
  return stay(lead + hint, s.stuck + 1)
}
