// Mock Socket.io global - needs to be refreshed after clearAllMocks
function setupSocketMock() {
  (global as any).io = {
    to: jest.fn().mockReturnThis(),
    emit: jest.fn(),
  };
}

setupSocketMock();

// Suppress console.error in tests
const originalConsoleError = console.error;
beforeAll(() => {
  console.error = jest.fn();
});
afterAll(() => {
  console.error = originalConsoleError;
});

afterEach(() => {
  jest.clearAllMocks();
  setupSocketMock();
});
