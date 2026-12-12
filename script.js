// inapp_gui.js
Java.perform(function () {
    console.log("[*] In-app GUI start");

    var enabled = false;

    // ---------- Fake token helper ----------
    var Tasks = Java.use("com.google.android.gms.tasks.Tasks");
    var DefaultToken = Java.use(
        "com.google.firebase.appcheck.internal.DefaultAppCheckToken"
    );
    var Provider = Java.use(
        "com.google.firebase.appcheck.playintegrity.internal.PlayIntegrityAppCheckProvider"
    );

    var FAKE_JWT =
        "eyJhbGciOiJSUzI1NiIsImtpZCI6ImZha2UifQ" +
        ".eyJhdWQiOlsicHJvamVjdHMvZmFrZSJdLCJleHAiOjQxMDI0NDQ4MDB9" +
        ".ZmFrZXNpZ25hdHVyZQ";
    var EXPIRE_MS = 4102444800000;

    function fakeToken() {
        try { return DefaultToken.$new(FAKE_JWT, EXPIRE_MS); }
        catch (e) {
            return DefaultToken.$new(FAKE_JWT, EXPIRE_MS, "fake-replay-id");
        }
    }

    var origGetToken = Provider.getToken;
    Provider.getToken.implementation = function () {
        if (!enabled) {
            console.log("[*] getToken -> original");
            return origGetToken.call(this);
        }
        console.log("[*] getToken -> FAKE");
        return Tasks.forResult(fakeToken());
    };

    // ---------- GUI ----------
    // Získáme Application context a ActivityThread pro běh na UI threadu
    var ActivityThread = Java.use("android.app.ActivityThread");
    var currentApp = ActivityThread.currentApplication();
    var context = currentApp.getApplicationContext();

    // Běh na UI threadu – WindowManager musí být volán z UI threadu!
    var Handler = Java.use("android.os.Handler");
    var Looper = Java.use("android.os.Looper");
    var uiHandler = Handler.$new(Looper.getMainLooper());

    var Runnable = Java.use("java.lang.Runnable");
    var guiRunnable = Java.registerClass({
        name: "com.frida.InAppGuiRunnable",
        implements: [Runnable],
        methods: {
            run: function () {
                try {
                    buildGui(context);
                } catch (e) {
                    console.log("[!] GUI build fail: " + e);
                }
            }
        }
    });
    uiHandler.post(guiRunnable.$new());

    // ---------- Build UI ----------
    function buildGui(ctx) {
        var WindowManager = Java.use("android.view.WindowManager");
        var WindowManagerLayoutParams = Java.use("android.view.WindowManager$LayoutParams");
        var PixelFormat = Java.use("android.graphics.PixelFormat");
        var Gravity = Java.use("android.view.Gravity");
        var LinearLayout = Java.use("android.widget.LinearLayout");
        var TextView = Java.use("android.widget.TextView");
        var Button = Java.use("android.widget.Button");
        var Build = Java.use("android.os.Build$VERSION");
        var Color = Java.use("android.graphics.Color");

        var wm = ctx.getSystemService(WindowManager.class);
        // Android 8+ = TYPE_APPLICATION_OVERLAY, starší = TYPE_PHONE
        var type = (Build.SDK_INT.value >= 26)
            ? WindowManagerLayoutParams.TYPE_APPLICATION_OVERLAY.value
            : WindowManagerLayoutParams.TYPE_PHONE.value;

        var flags = WindowManagerLayoutParams.FLAG_NOT_FOCUSABLE.value |
                    WindowManagerLayoutParams.FLAG_NOT_TOUCH_MODAL.value;

        var params = WindowManagerLayoutParams.$new(
            WindowManagerLayoutParams.WRAP_CONTENT,
            WindowManagerLayoutParams.WRAP_CONTENT,
            type,
            flags,
            PixelFormat.TRANSLUCENT.value
        );
        params.gravity = Gravity.TOP.value | Gravity.START.value;
        params.x = 20;
        params.y = 100;

        // Root layout
        var layout = LinearLayout.$new(ctx);
        layout.setOrientation(LinearLayout.VERTICAL.value);
        layout.setBackgroundColor(Color.parseColor("#DD222222"));

        // Title
        var title = TextView.$new(ctx);
        title.setText("AppCheck Bypass");
        title.setTextColor(Color.parseColor("#00FF00"));
        title.setTextSize(16);
        title.setPadding(20, 20, 20, 10);
        layout.addView(title);

        // Status
        var status = TextView.$new(ctx);
        status.setText("● OFF");
        status.setTextColor(Color.RED);
        status.setTextSize(14);
        status.setPadding(20, 0, 20, 10);
        layout.addView(status);

        // Toggle button
        var btn = Button.$new(ctx);
        btn.setText("ZAPNOUT");
        btn.setOnClickListener(Java.registerClass({
            name: "com.frida.ToggleListener",
            implements: [Java.use("android.view.View$OnClickListener")],
            methods: {
                onClick: function (v) {
                    enabled = !enabled;
                    if (enabled) {
                        status.setText("● ON");
                        status.setTextColor(Color.parseColor("#00FF00"));
                        btn.setText("VYPNOUT");
                        console.log("[+] Bypass ENABLED");
                    } else {
                        status.setText("● OFF");
                        status.setTextColor(Color.RED);
                        btn.setText("ZAPNOUT");
                        console.log("[-] Bypass DISABLED");
                    }
                }
            }
        }).$new());
        layout.addView(btn);

        // Close button
        var btnClose = Button.$new(ctx);
        btnClose.setText("Zavřít");
        btnClose.setOnClickListener(Java.registerClass({
            name: "com.frida.CloseListener",
            implements: [Java.use("android.view.View$OnClickListener")],
            methods: {
                onClick: function (v) {
                    try { wm.removeView(layout); } catch (e) {}
                }
            }
        }).$new());
        layout.addView(btnClose);

        wm.addView(layout, params);
        console.log("[+] GUI vykresleno");
    }

    console.log("[+] In-app GUI ready");
});