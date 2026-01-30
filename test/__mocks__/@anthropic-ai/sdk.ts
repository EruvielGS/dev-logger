// Mock for @anthropic-ai/sdk
export class Anthropic {
  constructor() {}
  
  messages = {
    create: jest.fn().mockResolvedValue({
      content: [{
        type: 'text',
        text: 'Mocked Claude response'
      }],
      usage: {
        input_tokens: 10,
        output_tokens: 5
      }
    })
  };
}
