import { createApp } from './app.factory';
import { AppointmentsService } from './appointments/appointments.service';
import { ChatRetentionService } from './chat/chat-retention.service';
import { loadConfig } from './config';
import { DailyAlertsService } from './notifications/daily-alerts.service';
import { InstantService } from './instant/instant.service';
import { PartiesService } from './parties/parties.service';
import { ProposalsService } from './proposals/proposals.service';

/** 1분마다: 만료된 제안 정리, 전날 확인 요청·마감, 약속 시작·끝, 다시 정하기 기한, 하루 한 번 알림, 오래된 대화 지우기 */
const TICK_MS = 60 * 1000;

async function main() {
  const app = await createApp(loadConfig());
  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port);
  console.log(`서버가 ${port}번 포트에서 실행 중입니다.`);

  const appointments = app.get(AppointmentsService);
  const proposals = app.get(ProposalsService);
  const parties = app.get(PartiesService);
  const instant = app.get(InstantService);
  const alerts = app.get(DailyAlertsService);
  const retention = app.get(ChatRetentionService);
  const cleanUp = async () => {
    const count = await retention.run();
    if (count > 0) console.log(`보관 기간이 지난 대화 ${count}건을 지웠습니다.`);
  };
  let running = false;
  setInterval(() => {
    if (running) return;
    running = true;
    Promise.all([proposals.expireDue(), appointments.settle(), parties.settleAll(), instant.settleAll(), alerts.run(), cleanUp()])
      // 오류 메시지에는 개인정보가 들어가지 않습니다. (이름·종류만 남김)
      .catch((error: Error) => console.error(`시간 작업 실패: ${error.name}`))
      .finally(() => (running = false));
  }, TICK_MS);
}

main().catch((error: Error) => {
  // 설정 오류 같은 시작 실패. 메시지에는 개인정보가 들어가지 않습니다.
  console.error(`서버를 시작하지 못했습니다: ${error.message}`);
  process.exit(1);
});
