import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import { json, NextFunction, Request, Response } from 'express';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors();
  // Member 2 - Feature 7: a photo search sends a shrunk photo (at most 2 MB), more than the
  // default 100 KB limit. Only this route accepts the larger body. (After CORS, so even a
  // "too large" error reaches the browser.) The parser is wrapped in its own function on
  // purpose: Nest leaves out its normal JSON parser if it finds one named "jsonParser",
  // which would leave every other route without a request body.
  const photoSearchJson = json({ limit: '3mb' });
  app.use('/api/v1/discovery/ai-search', (req: Request, res: Response, next: NextFunction) => photoSearchJson(req, res, next));
  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  const port = process.env.PORT || 5001;
  await app.listen(port);
  console.log(`ReWear MVC Backend running on: http://localhost:${port}/api/v1`);
}
bootstrap();
