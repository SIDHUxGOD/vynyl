import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import tracksRouter from "./tracks";
import artistsRouter from "./artists";
import albumsRouter from "./albums";
import playlistsRouter from "./playlists";
import libraryRouter from "./library";
import discoveryRouter from "./discovery";
import searchRouter from "./search";
import ytmusicRouter from "./ytmusic";
import lyricsRouter from "./lyrics";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(tracksRouter);
router.use(artistsRouter);
router.use(albumsRouter);
router.use(playlistsRouter);
router.use(libraryRouter);
router.use(discoveryRouter);
router.use(searchRouter);
router.use(ytmusicRouter);
router.use(lyricsRouter);

export default router;
