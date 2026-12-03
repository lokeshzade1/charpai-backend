import { NextFunction, Request, Response, Router } from 'express';
import multer from 'multer';
import VoiceController from '@controllers/voice.controller';
import { HttpException } from '@exceptions/HttpException';
import { Routes } from '@interfaces/routes.interface';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB max audio clip
    files: 1,
  },
});

const handleAudioUpload = (req: Request, res: Response, next: NextFunction) => {
  upload.any()(req, res, err => {
    if (err) {
      return next(new HttpException(400, err.message || 'Invalid audio upload'));
    }
    next();
  });
};

class VoiceRoute implements Routes {
  public path = '/voice';
  public router = Router();
  public voiceController = new VoiceController();

  constructor() {
    this.initializeRoutes();
  }

  private initializeRoutes() {
    this.router.post(`${this.path}/transcribe`, handleAudioUpload, this.voiceController.transcribeVoice);
    this.router.post(`${this.path}/match`, this.voiceController.matchTextOrder);
    this.router.get(`${this.path}/menu`, this.voiceController.getMenu);
    this.router.post(`${this.path}/learn-alias`, this.voiceController.confirmAlias);
    this.router.post(`${this.path}/bills`, this.voiceController.createBill);
    this.router.get(`/health`, this.voiceController.health);
  }
}

export default VoiceRoute;
