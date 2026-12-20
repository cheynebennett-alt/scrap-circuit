package au.com.cheynebennett.outbreakprotocol;

import android.annotation.SuppressLint;
import android.annotation.TargetApi;
import android.app.Activity;
import android.os.Build;
import android.os.Bundle;
import android.view.DisplayCutout;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.window.OnBackInvokedDispatcher;

import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;

/** Runs a single self-contained HTML game. The app never loads a remote page. */
public final class MainActivity extends Activity {
    // Only establishes a stable origin for localStorage. There is no HTTP request.
    private static final String ORIGIN = "https://appassets.androidplatform.net/";
    private static final String PAUSE =
            "if(typeof window.gamePause==='function'){window.gamePause()}";
    private static final String BACK =
            "typeof window.gameBack==='function' && window.gameBack()===true";

    private FrameLayout root;
    private WebView game;
    private boolean resumed;
    private boolean backPending;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
        }
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams layout = getWindow().getAttributes();
            layout.layoutInDisplayCutoutMode =
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(layout);
        }
        root = new FrameLayout(this);
        root.setBackgroundColor(getColor(R.color.night));
        root.setOnApplyWindowInsetsListener(this::applySafeArea);
        setContentView(root);
        if (Build.VERSION.SDK_INT >= 33) registerBack();
        immersive();
        loadGame();
    }

    // Keep canvas coordinates independent of camera holes, system gestures and
    // desktop window captions. Consume these insets once, outside the WebView.
    private WindowInsets applySafeArea(View view, WindowInsets insets) {
        if (Build.VERSION.SDK_INT >= 30) {
            android.graphics.Insets safe = insets.getInsets(WindowInsets.Type.displayCutout()
                    | WindowInsets.Type.mandatorySystemGestures() | WindowInsets.Type.captionBar());
            view.setPadding(safe.left, safe.top, safe.right, safe.bottom);
            return WindowInsets.CONSUMED;
        }
        if (Build.VERSION.SDK_INT >= 28) {
            DisplayCutout cutout = insets.getDisplayCutout();
            if (cutout != null) {
                view.setPadding(cutout.getSafeInsetLeft(), cutout.getSafeInsetTop(),
                        cutout.getSafeInsetRight(), cutout.getSafeInsetBottom());
                return insets.consumeDisplayCutout();
            }
        }
        view.setPadding(0, 0, 0, 0);
        return insets;
    }

    @SuppressWarnings("deprecation")
    private void immersive() {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController bars = getWindow().getInsetsController();
            if (bars != null) {
                bars.setSystemBarsBehavior(
                        WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                bars.hide(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
        }
    }

    @Override public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) immersive();
    }

    // Only trusted packaged code runs here. Do not add a JavaScript interface or
    // a fallback URL. All game visuals, scripts, sound and type are in the asset.
    @SuppressLint("SetJavaScriptEnabled")
    @SuppressWarnings("deprecation")
    private void loadGame() {
        root.removeAllViews();
        WebView view = new WebView(this);
        game = view;
        view.setBackgroundColor(getColor(R.color.night));
        view.setOverScrollMode(View.OVER_SCROLL_NEVER);
        view.setHorizontalScrollBarEnabled(false);
        view.setVerticalScrollBarEnabled(false);
        view.setLongClickable(false);
        view.setOnLongClickListener(ignored -> true);
        WebSettings settings = view.getSettings();
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setBlockNetworkLoads(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setGeolocationEnabled(false);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSupportMultipleWindows(false);
        settings.setSupportZoom(false);
        settings.setTextZoom(100);
        settings.setUseWideViewPort(true);
        settings.setDomStorageEnabled(true);
        settings.setJavaScriptEnabled(true);
        view.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest request) {
                return true;
            }

            @Override public void onPageFinished(WebView v, String url) {
                if (v == game && !resumed) v.evaluateJavascript(PAUSE, null);
            }

            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail detail) {
                if (v == game) offerRetry();
                return true;
            }
        });
        root.addView(view, new FrameLayout.LayoutParams(-1, -1));
        new Thread(() -> {
            try (InputStreamReader input = new InputStreamReader(
                    getAssets().open("index.html"), StandardCharsets.UTF_8)) {
                char[] buffer = new char[16384];
                StringBuilder output = new StringBuilder();
                for (int n; (n = input.read(buffer)) != -1; ) output.append(buffer, 0, n);
                String html = output.toString();
                runOnUiThread(() -> {
                    if (game == view) {
                        view.loadDataWithBaseURL(ORIGIN, html, "text/html", null, ORIGIN);
                    }
                });
            } catch (IOException error) {
                runOnUiThread(() -> {
                    if (game == view) offerRetry();
                });
            }
        }, "read-game").start();
    }

    private void offerRetry() {
        disposeGame();
        Button button = new Button(this);
        button.setText(R.string.retry);
        button.setOnClickListener(v -> loadGame());
        root.addView(button, new FrameLayout.LayoutParams(-2, -2, Gravity.CENTER));
    }

    @TargetApi(33)
    private void registerBack() {
        getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::handleBack);
    }

    // Compatibility hook for API 26–32. API 33+ registers the platform
    // OnBackInvokedDispatcher in onCreate, including Android 16 gestures.
    @SuppressLint("GestureBackNavigation")
    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() {
        if (Build.VERSION.SDK_INT < 33) handleBack();
        else super.onBackPressed();
    }

    private void handleBack() {
        if (backPending) return;
        WebView view = game;
        if (view == null) {
            finish();
            return;
        }
        backPending = true;
        view.evaluateJavascript(BACK, result -> {
            if (view != game) return;
            backPending = false;
            if (!"true".equals(result) && !moveTaskToBack(true)) finish();
        });
    }

    @Override protected void onPause() {
        resumed = false;
        if (game != null) {
            game.evaluateJavascript(PAUSE, null);
            game.onPause();
        }
        super.onPause();
    }

    @Override protected void onResume() {
        super.onResume();
        resumed = true;
        if (game != null) game.onResume();
        // Foregrounding resumes the renderer only. The player unpauses combat.
    }

    private void disposeGame() {
        WebView old = game;
        game = null;
        backPending = false;
        if (old != null) {
            root.removeView(old);
            old.destroy();
        }
    }

    @Override protected void onDestroy() {
        disposeGame();
        super.onDestroy();
    }
}
