// Mock for @octokit/rest
export class Octokit {
  constructor() {}
  
  rest = {
    repos: {
      listCommits: jest.fn().mockResolvedValue({
        data: []
      }),
      getContent: jest.fn().mockResolvedValue({
        data: { content: Buffer.from('').toString('base64') }
      })
    },
    git: {
      getCommit: jest.fn().mockResolvedValue({
        data: {
          sha: 'abc123',
          message: 'Test commit',
          author: {
            name: 'Test User',
            email: 'test@example.com',
            date: new Date().toISOString()
          },
          tree: { sha: 'tree123' },
          parents: []
        }
      })
    }
  };
}
