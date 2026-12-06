import AuthenticatedRequest from "@/server/auth/AuthenticatedRequest";
import { Request, ResponseToolkit } from "@hapi/hapi";
import { toAccountResponse } from '@/lib/accounts/serialize'


export async function show(request: AuthenticatedRequest | Request, h: ResponseToolkit) {

  return h.response({

    user: toAccountResponse((request as AuthenticatedRequest).account)

  })
  .code(200)

}

