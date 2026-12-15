import config from "./config/env";
import { initDB } from './config/db';
import app from './app';

const serverRunning = async() => {
  await initDB();

  app.listen(Number(config.port)|| 8000, () =>{
  console.log(`Express server running on port ${config.port}`);
});
};

serverRunning();