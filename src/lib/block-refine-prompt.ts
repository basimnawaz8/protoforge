// No path aliases here: this file is also bundled into the Netlify function.

export interface RefinableBlock {
  type: string
  variant?: string
  props: Record<string, unknown>
}

export function buildBlockRefinePrompt(block: RefinableBlock, instruction: string): string {
  return `You are a UI component designer for ProtoForge.
You are given a "${block.type}" component (variant: "${block.variant ?? 'default'}") with current properties:
${JSON.stringify(block.props, null, 2)}

User Instruction: "${instruction}"

Update the component's properties according to the user instruction while preserving the existing property names and value types.
Output a JSON object with this exact shape:
{
  "updatedProps": { ... },
  "explanation": "Brief explanation of changes"
}
Return ONLY valid JSON.`
}
