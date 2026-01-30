// Mock for openai
export class OpenAI {
  constructor() {}
  
  chat = {
    completions: {
      create: jest.fn().mockResolvedValue({
        choices: [{
          message: {
            content: 'Mocked OpenAI response',
            function_call: null
          }
        }],
        usage: {
          prompt_tokens: 10,
          completion_tokens: 5,
          total_tokens: 15
        }
      })
    }
  };
}
