package com.deckofdungeon.game;

import android.content.Intent;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import androidx.activity.SystemBarStyle;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    // 화면 끝까지 그리기를 명시한다 (2026-12-24 플레이 콘솔 "더 넓은 화면이 표시되지 않을 수 있습니다" 권고).
    // targetSdk 36이라 안드로이드 15+에서는 원래 끝까지 그려지고, 가려지는 몫은 Capacitor SystemBars가 비켜 준다.
    // 안드로이드 14 이하에서는 부르지 않는다 (2026-12-28): SystemBars가 여백을 넣는 코드가 15+ 전용이라,
    // WebView 140 미만인 14 이하 폰에서 부르면 상태 표시줄이 게임 윗부분을 덮는다. 안 부르면 1.0.2까지와 같다.
    // 막대 색은 투명 + dark 스타일(밝은 아이콘): 기본 auto는 폰이 밝은 모드면 어두운 아이콘이 되어
    // 게임의 어두운 바탕 위에서 시계·배터리가 안 보인다 (capacitor.config.ts SystemBars.style 'DARK'와 같은 뜻).
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // 도전 링크로 켰던 앱을 끄고 최근 앱 목록에서 다시 열면 안드로이드가 그 링크를 또 준다 — 끝난 도전이 다시 뜨지 않게 지운다
        Intent intent = getIntent();
        if (intent != null && intent.getData() != null && (intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) {
            intent.setData(null);
        }
        super.onCreate(savedInstanceState);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.VANILLA_ICE_CREAM) {
            EdgeToEdge.enable(this, SystemBarStyle.dark(Color.TRANSPARENT), SystemBarStyle.dark(Color.TRANSPARENT));
        }
    }

    // 아래 내비게이션 줄(홈·뒤로 가기)을 숨긴다 (2026-12-08 테스터: 화면 아래 UI를 가렸다).
    // 화면 아래 가장자리를 쓸어 올리면 잠깐 나타났다가 저절로 다시 숨는다. 뒤로 가기 몸짓·버튼은 그대로 쓴다.
    // 위 상태 표시줄(시계·배터리)은 둔다. 다른 앱에 갔다 오거나 키보드·알림창을 닫으면 줄이 다시 보이므로
    // 창이 초점을 받을 때마다 다시 숨긴다.
    private void hideNavigationBar() {
        WindowInsetsControllerCompat c = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        c.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        c.hide(WindowInsetsCompat.Type.navigationBars());
    }

    @Override
    public void onResume() {
        super.onResume();
        hideNavigationBar();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideNavigationBar();
    }
}
