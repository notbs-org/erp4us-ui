import type { Message } from './messages';

// Documents reports why a mailbox could not be read as one of these English sentences.
const errors: Record<string, Message> = {
  'The server could not be reached; check the host name and port':
    'mbErrorUnreachable',
  'The server did not answer in time': 'mbErrorTimeout',
  'The secure connection failed; check the TLS setting and the port, or the server certificate is not trusted':
    'mbErrorSecure',
  'The server rejected the user name or password': 'mbErrorLogin',
  'The configured folder does not exist on the server': 'mbErrorFolder',
  'The server refused the message or a recipient': 'mbErrorRefused',
  'The server answered in an unexpected way': 'mbErrorProtocol',
};

/** The reason in the reader's language; an unknown one as it came. */
export function mailErrorText(error: string, t: (key: Message) => string) {
  return Object.hasOwn(errors, error) ? t(errors[error]) : error;
}
