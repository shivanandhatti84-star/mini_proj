# STM32CubeIDE Setup Guide (NUCLEO-F446RE)

> **Important note:** Because STMicroelectronics' `Drivers/` (STM32CubeF4 HAL & CMSIS), startup file (`startup_stm32f446retx.s`), and linker script (`STM32F446RETX_FLASH.ld`) come from your local STM32CubeIDE installation, this folder provides the ready-to-paste `Core/Src/main.c` for both programs. Follow the ~2-minute steps below in STM32CubeIDE to generate the HAL scaffolding and flash the board.

---

## Program 14(a): Two Alternating LEDs (`PA5`, `PB0`)

1. Open **STM32CubeIDE** -> **File -> New -> STM32 Project**.
2. In **Board Selector**, search `NUCLEO-F446RE` -> **Next** -> Name it `Q14a_Two_LEDs_Alternating` -> **Finish**.
   - If asked *"Initialize all peripherals with their default Mode?"*, click **No** (or **Yes**—both work; `PA5` is already `GPIO_Output` on the Nucleo preset).
3. In the `.ioc` **Pinout & Configuration** tab:
   - Click **PA5** -> select `GPIO_Output`.
   - Click **PB0** -> select `GPIO_Output`.
4. Open the **Clock Configuration** tab:
   - Set **HCLK (MHz)** to `180` and press **Enter** (let CubeMX auto-solve PLL/dividers).
   - Verify **HCLK = 180 MHz** (and if using CubeMX's HSE Bypass 8 MHz clock, you can keep CubeMX's `SystemClock_Config()` or paste ours—both give 180 MHz).
5. Press **Ctrl + S** to save and generate code.
6. Replace `Core/Src/main.c` in your CubeIDE project with `Q14a_Two_LEDs_Alternating/Core/Src/main.c`.
   - *(Tip: If you kept CubeMX's default HSE Bypass clock on the Nucleo board, either keep CubeMX's `SystemClock_Config()` or use the HSI one already inside `main.c`—both run at 180 MHz.)*
7. Connect the **NUCLEO-F446RE** via USB, wire the LEDs (`PA5` -> `330 Ω` -> LED1 -> `GND`, `PB0` -> `330 Ω` -> LED2 -> `GND`), and click **Run (▶)**.

---

## Program 14(b): Buzzer with TIM2 Interrupt (`PB0`, 5 s OFF / 3 s ON)

1. Open **STM32CubeIDE** -> **File -> New -> STM32 Project**.
2. Select **NUCLEO-F446RE** -> Name it `Q14b_Timer_Buzzer` -> **Finish**.
3. In the `.ioc` **Pinout & Configuration** tab:
   - Click **PB0** -> select `GPIO_Output`.
   - Expand **Timers -> TIM2**:
     - **Clock Source**: `Internal Clock`
     - **Parameter Settings**:
       - **Prescaler (PSC)**: `89`
       - **Counter Mode**: `Up`
       - **Counter Period (ARR)**: `9999`
     - **NVIC Settings** tab (under TIM2):
       - Check **TIM2 global interrupt** (`Enabled`) — **critical!** Without this, `TIM2_IRQHandler()` in `stm32f4xx_it.c` and `HAL_NVIC_EnableIRQ(TIM2_IRQn)` in `stm32f4xx_hal_msp.c` will not be generated.
4. Open the **Clock Configuration** tab:
   - Set **HCLK (MHz)** to `180` and press **Enter**.
   - Verify **APB1 Timer clocks (MHz)** shows **`90` MHz** (since `PCLK1 = 45 MHz` with `/4` divider -> timer clock `= 2 × 45 MHz = 90 MHz`).
5. Press **Ctrl + S** to save and generate code.
6. Replace `Core/Src/main.c` in your CubeIDE project with `Q14b_Timer_Buzzer/Core/Src/main.c`.
7. Connect **PB0** -> Buzzer (+) and **GND** -> Buzzer (-), plug in the Nucleo USB cable, and click **Run (▶)**.
   - *(Optional debugging)*: In **Debug** mode, add `tim2_ticks` and `buzzer_state` to **Live Expressions** to watch `tim2_ticks` count `0..500` (OFF) and `0..300` (ON) in real time.
