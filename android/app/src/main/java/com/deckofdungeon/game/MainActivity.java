package com.deckofdungeon.game;

import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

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
