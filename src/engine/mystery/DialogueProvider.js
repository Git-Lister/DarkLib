/**
 * DialogueProvider contract for constrained NPC dialogue. Concrete providers
 * receive only request data already gated by trust, clues and case stage.
 */

export class DialogueProvider {
  async generate(request) {
    throw new Error('not implemented');
  }
}

export class TemplateDialogueProvider extends DialogueProvider {
  async generate(request = {}) {
    const fallbackText =
      request && typeof request.fallbackText === 'string' ? request.fallbackText : '';

    return {
      dialogue: fallbackText,
      usedKnowledgeIds: [],
      newDisclosures: [],
      moodDelta: {},
      suggestedActions: [],
    };
  }
}

export default DialogueProvider;
