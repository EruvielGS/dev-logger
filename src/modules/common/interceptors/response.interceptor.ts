import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  StreamableFile,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

/**
 * Response structure for successful API calls
 */
export interface Response<T> {
  success: boolean;
  statusCode: number;
  message?: string;
  data: T;
  timestamp: string;
}

/**
 * Global interceptor to transform all responses into a consistent format
 * Skips transformation for StreamableFile (binary responses)
 */
@Injectable()
export class ResponseInterceptor<T> implements NestInterceptor<T, Response<T> | StreamableFile | Buffer> {
  intercept(context: ExecutionContext, next: CallHandler): Observable<Response<T> | StreamableFile | Buffer> {
    const statusCode = context.switchToHttp().getResponse().statusCode;

    return next.handle().pipe(
      map((data) => {
        // Don't wrap StreamableFile responses (binary files like Excel, PDF, etc.)
        if (data instanceof StreamableFile) {
          return data;
        }
        
        // Don't wrap if it's already a Buffer (raw binary data)
        if (Buffer.isBuffer(data)) {
          return data;
        }

        // Wrap JSON responses
        return {
          success: true,
          statusCode,
          data,
          timestamp: new Date().toISOString(),
        };
      }),
    );
  }
}
