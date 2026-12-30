import { handleApiRequest } from '../../api/_lib/handler.js';

export default async function handler(req: Request): Promise<Response> {
  return handleApiRequest(req);
}
