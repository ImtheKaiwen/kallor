# 📂 Dinamik Ada Durum Klasörü (States Guide)

Bu klasör, Dinamik Ada'nın sahip olduğu durum (state) arayüzlerini ve FSM (Sonlu Durum Makinesi) yapılandırmalarını içerir. Buradaki her durum, modüler ve kendi kendine yeten (self-contained) bağımsız birer paket olarak tasarlanmıştır.

---

## 🛠️ Bir Durumun Klasör Yapısı

Her durum modülü, şu 3 temel dosyadan oluşur:
1.  **`index.tsx`**: Modun React görünüm kodunu içerir.
2.  **`styles.css`**: Sadece bu moda özel yerel CSS stillerini barındırır ve `index.tsx` içinde (`import './styles.css'`) doğrudan yüklenir.
3.  **`config.ts`**: Durumun Sonlu Durum Makinesi ayarlarını (`StateConfig` veri yapısı) tanımlar:
    *   Ada boyutları (`width`, `height`).
    *   Köşe yuvarlaklığı (`borderRadius`).
    *   Render edilecek bileşen (`component`).
    *   Geçiş izni olan durumlar (`allowedTransitions` - Boş bırakılırsa her yerden geçişe izin verilir).

---

## 🚀 Yeni Bir Durum (State) Ekleme

1.  Bu klasör altında yeni bir klasör oluşturun (örn: `MyNewState`).
2.  İçine `index.tsx`, `styles.css` ve `config.ts` dosyalarını ekleyin.
3.  `config.ts` içinde durum ayarlarını tanımlayın:
    ```typescript
    import { StateConfig } from '../../stateManager';
    import MyNewComponent from './index';

    export const MyNewState: StateConfig = {
      name: 'MY_NEW_STATE',
      width: 300,
      height: 80,
      borderRadius: 24,
      component: MyNewComponent,
      allowedTransitions: ['IDLE'] // Sadece IDLE durumundayken bu duruma geçilebilir
    };
    ```
4.  `src/components/DynamicIsland/states/registry.ts` dosyasını açıp durumunuzu içe aktarın ve `stateManager.registerState(MyNewState)` satırını ekleyin.

---

## 🧼 Temiz Bir Başlangıç Yapma (Sıfır Durumlu Şablon)

Eğer mevcut Pomodoro şablonunu kullanmak istemiyor ve sıfırdan kendi uygulamanızı tasarlamak istiyorsanız:

1.  `states/` klasörü altındaki Pomodoro durum klasörlerini silin:
    *   `Splash/`, `AccountSelection/`, `Onboarding/`, `Idle/`, `Dashboard/`, vb.
2.  `src/components/DynamicIsland/states/registry.ts` dosyasındaki tüm içe aktarmaları (`import`) ve kayıtları (`stateManager.registerState(...)`) silin.
3.  Kendi yeni durum klasörünüzü oluşturun (örn: `Compact`) ve `registry.ts` dosyasına kaydedin.
4.  `src/App.tsx` dosyasında `appState` varsayılan değerini ve tip tanımlarını kendi yeni durumunuza göre güncelleyin.
