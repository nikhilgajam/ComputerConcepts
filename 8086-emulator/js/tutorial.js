/* ============================================================================
   8086 Studio — Interactive Tutorial & Architecture Academy
   ============================================================================ */
(function (global) {
  "use strict";

  global.TUTORIAL_8086 = [
    {
      id: "intro",
      title: "1. What is the Intel 8086?",
      badge: "Architecture",
      summary: "Understand the CPU that launched the x86 era, how it reads instructions, and how this IDE models the entire system.",
      sections: [
        {
          heading: "The 16-Bit Pioneer",
          html: `<p>The <strong>Intel 8086</strong> (1978) is a classic <strong>16-bit microprocessor</strong>. "16-bit" means its ALU, internal registers, and data bus process 16 bits (2 bytes, values <code>0</code> to <code>65,535</code>) at a time. Its <strong>20-bit address bus</strong> can address <code>2<sup>20</sup> = 1,048,576</code> bytes (<strong>1 MB</strong>) of memory.</p>
          <p>Inside the 8086, two units work in parallel:</p>
          <ul class="tut-list">
            <li><strong>BIU (Bus Interface Unit):</strong> Fetches instructions from memory using <code>CS:IP</code>, manages the 6-byte prefetch queue, and calculates 20-bit physical addresses.</li>
            <li><strong>EU (Execution Unit):</strong> Decodes and executes instructions, performs math/logic in the ALU, updates <code>FLAGS</code>, and reads/writes general-purpose registers.</li>
          </ul>`
        },
        {
          heading: "The Fetch–Decode–Execute Cycle",
          html: `<div class="tut-diagram">
            <div class="tut-step"><strong>1. FETCH</strong><span>Read byte(s) at <code>CS:IP</code></span></div>
            <div class="tut-arrow">&rarr;</div>
            <div class="tut-step"><strong>2. DECODE</strong><span>Parse opcode &amp; ModR/M</span></div>
            <div class="tut-arrow">&rarr;</div>
            <div class="tut-step"><strong>3. EXECUTE</strong><span>ALU / Memory / I/O op</span></div>
            <div class="tut-arrow">&rarr;</div>
            <div class="tut-step"><strong>4. UPDATE</strong><span>Advance <code>IP</code> &amp; <code>FLAGS</code></span></div>
          </div>
          <p>In <strong>8086 Studio</strong>, press <strong>Step (F7)</strong> to run one full cycle at a time and watch <code>IP</code>, registers, flags, and memory flash as they change.</p>`
        }
      ],
      tryTitle: "Try a Minimal Program (Registers + Halt)",
      tryTab: "terminal",
      tryCode: `; Lesson 1: Watch AX, BX, and IP change one step at a time!
; Press F7 (Step) repeatedly and watch the yellow highlight.
ORG 100h

start:
    MOV AX, 1234h       ; Load 1234h into AX
    MOV BX, 0005h       ; Load 5 into BX
    ADD AX, BX          ; AX becomes 1239h
    HLT                 ; Stop the CPU
`
    },
    {
      id: "registers",
      title: "2. CPU Registers",
      badge: "Core State",
      summary: "Learn every single register inside the 8086, including how AX/BX/CX/DX split into high and low 8-bit halves.",
      sections: [
        {
          heading: "General Purpose Registers (16-bit & 8-bit)",
          html: `<table class="tut-table">
            <thead><tr><th>16-Bit</th><th>High / Low (8-bit)</th><th>Conventional Role</th></tr></thead>
            <tbody>
              <tr><td><code>AX</code></td><td><code>AH</code> : <code>AL</code></td><td><strong>Accumulator</strong> — primary math, I/O (<code>IN</code>/<code>OUT</code>), <code>MUL</code>/<code>DIV</code>, interrupt function (<code>AH</code>)</td></tr>
              <tr><td><code>BX</code></td><td><code>BH</code> : <code>BL</code></td><td><strong>Base</strong> — memory base pointer (<code>[BX]</code>), lookup tables (<code>XLAT</code>)</td></tr>
              <tr><td><code>CX</code></td><td><code>CH</code> : <code>CL</code></td><td><strong>Counter</strong> — loop count (<code>LOOP</code>, <code>REP</code>), shift/rotate count (<code>CL</code>)</td></tr>
              <tr><td><code>DX</code></td><td><code>DH</code> : <code>DL</code></td><td><strong>Data</strong> — high word of <code>MUL</code>/<code>DIV</code>, I/O port address (<code>DX</code>), char output</td></tr>
            </tbody>
          </table>
          <p class="tut-tip"><strong>Tip:</strong> Changing <code>AL</code> automatically changes the lower byte of <code>AX</code>! In the right panel, <code>AX</code> displays both the full 16-bit hex value and <code>AH:AL</code>.</p>`
        },
        {
          heading: "Pointer, Index & Segment Registers",
          html: `<ul class="tut-list">
            <li><code>SI</code> (Source Index) &amp; <code>DI</code> (Destination Index): Offset pointers for arrays and string ops (<code>MOVSB</code>, <code>STOSB</code>).</li>
            <li><code>SP</code> (Stack Pointer) &amp; <code>BP</code> (Base Pointer): Manage the stack inside segment <code>SS</code>.</li>
            <li><code>IP</code> (Instruction Pointer): Offset of the next instruction inside <code>CS</code>.</li>
            <li><code>CS</code> (Code), <code>DS</code> (Data), <code>ES</code> (Extra), <code>SS</code> (Stack): 16-bit segment bases for the 1 MB memory space.</li>
          </ul>`
        }
      ],
      tryTitle: "Try 16-bit vs 8-bit Register Splits",
      tryTab: "terminal",
      tryCode: `; Lesson 2: Modify AH and AL independently and watch AX!
ORG 100h

start:
    MOV AX, 0000h       ; Clear AX
    MOV AH, 0ABh        ; Set high byte -> AX = AB00h
    MOV AL, 0CDh        ; Set low byte  -> AX = ABCDh
    XCHG AH, AL         ; Swap halves   -> AX = CDABh
    MOV BX, AX          ; Copy AX to BX
    HLT
`
    },
    {
      id: "memory",
      title: "3. Segmented Memory (1 MB)",
      badge: "Addressing",
      summary: "Why 16-bit registers can reach 20-bit (1 MB) memory using Segment:Offset pairs.",
      sections: [
        {
          heading: "The Physical Address Formula",
          html: `<p>A single 16-bit register can only count to <code>0xFFFF</code> (64 KB). To reach <strong>1 MB</strong> (<code>0x00000</code>–<code>0xFFFFF</code>), the 8086 combines a <strong>Segment</strong> and an <strong>Offset</strong>:</p>
          <div class="tut-formula">Physical Address = (Segment &times; 16) + Offset &nbsp;=&nbsp; (Segment &lt;&lt; 4) + Offset</div>
          <p>For example, <code>0100:002A</code> becomes <code>01000 + 002A = 0102Ah</code>. Different pairs can point to the exact same byte!</p>`
        },
        {
          heading: "Interactive Address Calculator",
          html: `<div class="tut-calc">
            <label>Segment (hex) <input id="calcSeg" type="text" value="0100" maxlength="4" /></label>
            <span class="tut-colon">:</span>
            <label>Offset (hex) <input id="calcOff" type="text" value="002A" maxlength="4" /></label>
            <span class="tut-eq">=</span>
            <div class="tut-calc-out">
              <div>Physical: <strong id="calcPhys">0x0102A</strong></div>
              <div class="tut-calc-sub" id="calcMath">(0x01000 + 0x002A)</div>
            </div>
          </div>`
        },
        {
          heading: "Memory Map in 8086 Studio",
          html: `<table class="tut-table">
            <thead><tr><th>Range</th><th>Purpose</th></tr></thead>
            <tbody>
              <tr><td><code>00000–003FF</code></td><td>Interrupt Vector Table (IVT — 256 vectors × 4 bytes)</td></tr>
              <tr><td><code>01000–10FFF</code></td><td>Default Program Segment (<code>CS=DS=ES=SS=0100h</code>)</td></tr>
              <tr><td><code>A0000–AFA00</code></td><td>VGA Graphics Framebuffer (Mode 13h, 320×200)</td></tr>
              <tr><td><code>B8000–B8FA0</code></td><td>CGA/VGA Color Text Buffer (80×25, 2 bytes/cell)</td></tr>
              <tr><td><code>F0000–F00FF</code></td><td>Simulated BIOS/DOS ROM interrupt stubs (<code>IRET</code>)</td></tr>
            </tbody>
          </table>`
        }
      ],
      tryTitle: "Try Writing Directly to Memory",
      tryTab: "terminal",
      tryCode: `; Lesson 3: Store & load values from memory using [offset] and [BX]
ORG 100h

start:
    MOV BX, OFFSET data_byte
    MOV AL, [BX]            ; Read byte from DS:BX into AL (42h)
    ADD AL, 10h             ; AL = 52h
    MOV [BX+1], AL          ; Write 52h right next to it in RAM!
    HLT

data_byte DB 42h, 00h
`
    },
    {
      id: "flags",
      title: "4. The FLAGS Register",
      badge: "Status Bits",
      summary: "How the CPU remembers zero, carry, negative, and overflow results for conditional jumps.",
      sections: [
        {
          heading: "Status Flags (Updated by ALU)",
          html: `<table class="tut-table">
            <thead><tr><th>Flag</th><th>Name</th><th>When Set (= 1)</th></tr></thead>
            <tbody>
              <tr><td><code>CF</code></td><td>Carry</td><td>Unsigned overflow/borrow out of MSB (bit 7 or 15).</td></tr>
              <tr><td><code>ZF</code></td><td>Zero</td><td>Result is exactly <code>0</code> (used by <code>JE</code>/<code>JZ</code>, <code>JNE</code>/<code>JNZ</code>).</td></tr>
              <tr><td><code>SF</code></td><td>Sign</td><td>Most significant bit of result is <code>1</code> (negative in two's complement).</td></tr>
              <tr><td><code>OF</code></td><td>Overflow</td><td>Signed arithmetic overflow (e.g., <code>127 + 1 = -128</code>).</td></tr>
              <tr><td><code>PF</code></td><td>Parity</td><td>Even number of <code>1</code> bits in the low byte of result.</td></tr>
              <tr><td><code>AF</code></td><td>Auxiliary</td><td>Carry/borrow between bit 3 and bit 4 (used by BCD adjust ops).</td></tr>
            </tbody>
          </table>`
        },
        {
          heading: "Control Flags",
          html: `<ul class="tut-list">
            <li><code>DF</code> (Direction): <code>0</code> (<code>CLD</code>) increments <code>SI</code>/<code>DI</code> in string ops; <code>1</code> (<code>STD</code>) decrements them.</li>
            <li><code>IF</code> (Interrupt): Enables/disables maskable hardware interrupts (<code>STI</code>/<code>CLI</code>).</li>
            <li><code>TF</code> (Trap): Single-step debug mode flag.</li>
          </ul>`
        }
      ],
      tryTitle: "Try Flipping ZF, CF, SF, and OF",
      tryTab: "terminal",
      tryCode: `; Lesson 4: Watch the FLAGS panel light up on every step!
ORG 100h

start:
    MOV AL, 05h
    SUB AL, 05h         ; Result = 0 -> ZF = 1, PF = 1
    MOV AL, 0FFh
    ADD AL, 01h         ; Unsigned wrap -> CF = 1, ZF = 1
    MOV AL, 7Fh         ; +127 signed
    ADD AL, 01h         ; -128 signed -> OF = 1, SF = 1
    HLT
`
    },
    {
      id: "syntax",
      title: "5. Assembly Syntax & Directives",
      badge: "Language",
      summary: "Write clean 8086 assembly using labels, comments, number bases, DB/DW data, and EQU constants.",
      sections: [
        {
          heading: "Anatomy of a Line",
          html: `<pre class="tut-code">label:  MNEMONIC  destination, source   ; optional comment</pre>
          <p>Numbers can be written in any base:</p>
          <ul class="tut-list">
            <li><strong>Decimal:</strong> <code>42</code> or <code>42d</code></li>
            <li><strong>Hexadecimal:</strong> <code>0FFh</code> or <code>0xFF</code> (leading <code>0</code> if it starts with A–F!)</li>
            <li><strong>Binary:</strong> <code>101010b</code> or <code>0b101010</code></li>
            <li><strong>Character:</strong> <code>'A'</code> (ASCII <code>65</code> / <code>41h</code>)</li>
          </ul>`
        },
        {
          heading: "Common Directives",
          html: `<ul class="tut-list">
            <li><code>ORG 100h</code> — Sets the starting offset (classic <code>.COM</code> layout).</li>
            <li><code>DB</code> / <code>DW</code> / <code>DD</code> — Define Byte (8-bit), Word (16-bit), or Doubleword (32-bit) data.</li>
            <li><code>DUP(...)</code> — Repeat values, e.g., <code>buf DB 20 DUP(0)</code>.</li>
            <li><code>EQU</code> — Define a constant alias, e.g., <code>PORT_LED EQU 04h</code>.</li>
            <li><code>OFFSET name</code> — Get the memory offset address of a variable/label.</li>
          </ul>`
        }
      ],
      tryTitle: "Try Directives & Constants",
      tryTab: "terminal",
      tryCode: `; Lesson 5: Using EQU, DB, DW, OFFSET, and strings
PORT_LED EQU 04h

ORG 100h

start:
    MOV AL, 10101010b   ; Binary literal
    OUT PORT_LED, AL    ; Light alternating LEDs (check I/O Devices tab!)
    MOV DX, OFFSET msg
    MOV AH, 09h
    INT 21h
    HLT

msg DB 'Syntax demo complete!$'
`
    },
    {
      id: "math",
      title: "6. Arithmetic, Logic & Shifts",
      badge: "ALU Ops",
      summary: "Master addition, subtraction, multiplication, division, bitwise masks, and bit shifts.",
      sections: [
        {
          heading: "Multiply & Divide Rules",
          html: `<ul class="tut-list">
            <li><strong>8-bit <code>MUL src</code>:</strong> <code>AL × src → AX</code></li>
            <li><strong>16-bit <code>MUL src</code>:</strong> <code>AX × src → DX:AX</code> (32-bit result!)</li>
            <li><strong>8-bit <code>DIV src</code>:</strong> <code>AX ÷ src → AL</code> (quotient), <code>AH</code> (remainder)</li>
            <li><strong>16-bit <code>DIV src</code>:</strong> <code>DX:AX ÷ src → AX</code> (quotient), <code>DX</code> (remainder)</li>
          </ul>
          <p class="tut-tip"><strong>Watch out:</strong> Always clear <code>DX</code> (<code>MOV DX, 0</code>) before an unsigned 16-bit <code>DIV</code>, otherwise leftover bits in <code>DX</code> will cause wrong results or a divide-overflow error.</p>`
        },
        {
          heading: "Bitwise & Shift Operations",
          html: `<p><code>AND</code> clears bits (masking), <code>OR</code> sets bits, <code>XOR</code> toggles bits (and <code>XOR AX, AX</code> zeroes a register). Shifts (<code>SHL</code>/<code>SHR</code>/<code>SAR</code>) and rotates (<code>ROL</code>/<code>ROR</code>/<code>RCL</code>/<code>RCR</code>) take a count of <code>1</code> or <code>CL</code>.</p>`
        }
      ],
      tryTitle: "Try MUL, DIV, XOR, and SHL",
      tryTab: "terminal",
      tryCode: `; Lesson 6: Arithmetic and bitwise operations
ORG 100h

start:
    MOV AX, 100
    MOV BX, 7
    MOV DX, 0           ; Always clear DX before 16-bit DIV
    DIV BX              ; AX = 14 (quotient), DX = 2 (remainder)

    MOV CX, 3
    MUL CX              ; AX = 14 * 3 = 42 (002Ah)

    SHL AX, 1           ; Multiply by 2 via left shift -> 84 (0054h)
    XOR BX, BX          ; Fast zero -> BX = 0000h
    HLT
`
    },
    {
      id: "control",
      title: "7. Jumps, Branches & Loops",
      badge: "Control Flow",
      summary: "Use CMP with conditional jumps and the CX-powered LOOP instruction to control program flow.",
      sections: [
        {
          heading: "Unsigned vs Signed Comparisons",
          html: `<p><code>CMP a, b</code> computes <code>a - b</code> and updates flags without changing <code>a</code>. Choose the right jump:</p>
          <table class="tut-table">
            <thead><tr><th>Meaning</th><th>Unsigned</th><th>Signed</th></tr></thead>
            <tbody>
              <tr><td>Equal / Not Equal</td><td><code>JE</code>/<code>JZ</code>, <code>JNE</code>/<code>JNZ</code></td><td><code>JE</code>/<code>JZ</code>, <code>JNE</code>/<code>JNZ</code></td></tr>
              <tr><td>Greater / Above</td><td><code>JA</code>, <code>JAE</code></td><td><code>JG</code>, <code>JGE</code></td></tr>
              <tr><td>Less / Below</td><td><code>JB</code>, <code>JBE</code></td><td><code>JL</code>, <code>JLE</code></td></tr>
            </tbody>
          </table>`
        },
        {
          heading: "Hardware LOOP Instruction",
          html: `<p><code>LOOP target</code> automatically decrements <code>CX</code> by 1 and jumps if <code>CX != 0</code>. It is ideal for counted loops like summing arrays or printing strings.</p>`
        }
      ],
      tryTitle: "Try Summing 1 to 10 with LOOP",
      tryTab: "terminal",
      tryCode: `; Lesson 7: Sum 1 + 2 + ... + 10 using LOOP (result AX = 55 = 0037h)
ORG 100h

start:
    MOV AX, 0           ; Running sum
    MOV CX, 10          ; Counter: 10 down to 1

sum_loop:
    ADD AX, CX
    LOOP sum_loop       ; Decrements CX; repeats while CX != 0

    ; Check AX: 0037h = 55 decimal!
    HLT
`
    },
    {
      id: "stack",
      title: "8. The Stack & Procedures",
      badge: "Memory",
      summary: "Understand LIFO stacks, how SP grows downward, and how CALL/RET build reusable subroutines.",
      sections: [
        {
          heading: "How the Stack Works",
          html: `<p>The stack lives in segment <code>SS</code> at offset <code>SP</code>. It grows <strong>downward</strong> in memory:</p>
          <ul class="tut-list">
            <li><code>PUSH AX</code>: Subtracts <code>2</code> from <code>SP</code>, then writes <code>AX</code> to <code>SS:SP</code>.</li>
            <li><code>POP BX</code>: Reads 16-bit value from <code>SS:SP</code> into <code>BX</code>, then adds <code>2</code> to <code>SP</code>.</li>
            <li><code>CALL func</code>: Pushes the return <code>IP</code> onto the stack and jumps to <code>func</code>.</li>
            <li><code>RET</code>: Pops the return address back into <code>IP</code>.</li>
          </ul>
          <p class="tut-tip">Switch the bottom-right inspector to the <strong>Stack</strong> tab while stepping to watch words push and pop in real time!</p>`
        }
      ],
      tryTitle: "Try CALL / RET & PUSH / POP",
      tryTab: "terminal",
      tryCode: `; Lesson 8: Open the "Stack" tab (bottom-right) and Step (F7)!
ORG 100h

start:
    MOV AX, 1111h
    MOV BX, 2222h
    PUSH AX             ; SP decreases by 2
    PUSH BX             ; SP decreases by 2
    CALL double_it      ; Pushes return IP
    POP CX              ; CX = 2222h
    POP DX              ; DX = 1111h
    HLT

double_it:
    ADD AX, AX          ; AX = 2222h
    RET                 ; Pops return IP
`
    },
    {
      id: "interrupts",
      title: "9. BIOS & DOS Interrupts",
      badge: "System I/O",
      summary: "Print text, read keyboard input, move the cursor, and exit cleanly using INT 10h, INT 16h, and INT 21h.",
      sections: [
        {
          heading: "What is an Interrupt?",
          html: `<p><code>INT n</code> looks up a 4-byte handler address at <code>0000:(n×4)</code> in the <strong>Interrupt Vector Table (IVT)</strong>. In 8086 Studio, BIOS and DOS services are built right in:</p>
          <table class="tut-table">
            <thead><tr><th>Interrupt</th><th>Common Functions</th></tr></thead>
            <tbody>
              <tr><td><code>INT 21h</code></td><td><code>AH=09h</code> print <code>$</code>-string at <code>DS:DX</code> · <code>AH=02h</code> print char <code>DL</code> · <code>AH=01h</code>/<code>0Ah</code> read keyboard · <code>AH=4Ch</code> exit</td></tr>
              <tr><td><code>INT 10h</code></td><td><code>AH=00h</code> set video mode · <code>AH=02h</code> set cursor · <code>AH=0Ch</code> draw pixel · <code>AH=0Eh</code> teletype char</td></tr>
              <tr><td><code>INT 16h</code></td><td><code>AH=00h</code> wait for keystroke · <code>AH=01h</code> check keyboard buffer</td></tr>
            </tbody>
          </table>`
        }
      ],
      tryTitle: "Try Printing with INT 21h",
      tryTab: "terminal",
      tryCode: `; Lesson 9: Print a character and a string via DOS INT 21h
ORG 100h

start:
    MOV DX, OFFSET greeting
    MOV AH, 09h         ; Print '$'-terminated string
    INT 21h

    MOV DL, '!'         ; Single character output
    MOV AH, 02h
    INT 21h

    MOV AH, 4Ch         ; Exit program cleanly
    INT 21h

greeting DB 'Interrupts make I/O easy', '$'
`
    },
    {
      id: "hardware",
      title: "10. I/O Ports & Graphics",
      badge: "Peripherals",
      summary: "Control virtual hardware (LEDs, switches, 7-segment, LCD, traffic lights, stepper motor) and draw pixels in Mode 13h.",
      sections: [
        {
          heading: "Port-Mapped I/O (IN / OUT)",
          html: `<p>The 8086 has a separate <strong>64 KB I/O port space</strong> accessed with <code>IN</code> and <code>OUT</code>. Open the <strong>I/O Devices</strong> tab to watch your code control real peripherals:</p>
          <table class="tut-table">
            <thead><tr><th>Port</th><th>Device</th></tr></thead>
            <tbody>
              <tr><td><code>04h</code></td><td>8-Bit LED Bar (<code>OUT 04h, AL</code>)</td></tr>
              <tr><td><code>05h</code></td><td>8-Bit DIP Switches (<code>IN AL, 05h</code>)</td></tr>
              <tr><td><code>06h</code></td><td>Traffic Light Controller (bits 0–2 NS, 3–5 EW)</td></tr>
              <tr><td><code>07h</code></td><td>4-Phase Stepper Motor (coils A..D on bits 0–3)</td></tr>
              <tr><td><code>08h / 09h</code></td><td>16×2 Character LCD (command / ASCII char)</td></tr>
              <tr><td><code>10h–15h</code></td><td>4-Digit 7-Segment Display (raw / auto-hex / auto-dec)</td></tr>
            </tbody>
          </table>`
        },
        {
          heading: "Where to Go Next",
          html: `<p>Open the <strong>Examples Library</strong> dropdown in the top bar to explore all 12 full programs—including direct VGA text banners, recursive factorial, bubble sort, traffic light cycles, stepper motor rotation, and 320×200 Mode 13h graphics!</p>`
        }
      ],
      tryTitle: "Try Controlling LEDs, 7-Seg & LCD Together",
      tryTab: "hardware",
      tryCode: `; Lesson 10: Drive LEDs (04h), 7-Segment (15h) & LCD (08h/09h)
; Look at the "I/O Devices" tab and press Run (F5)!
ORG 100h

start:
    MOV AL, 0FFh
    OUT 04h, AL         ; All 8 LEDs ON

    MOV AL, 86          ; Display "86" on 7-Segment
    OUT 15h, AL

    MOV AL, 01h         ; Clear LCD
    OUT 08h, AL
    MOV AL, 80h         ; Move to Row 0, Col 0
    OUT 08h, AL
    MOV SI, OFFSET msg
p_loop:
    MOV AL, [SI]
    CMP AL, 0
    JE  done
    OUT 09h, AL
    INC SI
    JMP p_loop
done:
    HLT

msg DB '8086 MASTERED!!', 0
`
    },
    {
      id: "addressing_modes",
      title: "11. Addressing Modes Deep Dive",
      badge: "Addressing",
      summary: "Master every single way the 8086 locates operands — plus the key difference between LEA and OFFSET.",
      sections: [
        {
          heading: "All 8086 Addressing Modes",
          html: `<table class="tut-table">
            <thead><tr><th>Mode</th><th>Example</th><th>How Operand is Found</th></tr></thead>
            <tbody>
              <tr><td><strong>Immediate</strong></td><td><code>MOV AX, 1234h</code></td><td>Constant encoded right inside the instruction.</td></tr>
              <tr><td><strong>Register</strong></td><td><code>MOV AX, BX</code></td><td>Data lives directly inside a CPU register (fastest).</td></tr>
              <tr><td><strong>Direct</strong></td><td><code>MOV AL, [0200h]</code></td><td>Fixed offset inside default segment <code>DS</code>.</td></tr>
              <tr><td><strong>Register Indirect</strong></td><td><code>MOV AL, [BX]</code></td><td>Offset held in <code>BX</code>, <code>SI</code>, <code>DI</code> (DS) or <code>BP</code> (SS).</td></tr>
              <tr><td><strong>Based / Indexed</strong></td><td><code>MOV AL, [SI+4]</code></td><td>Register + constant displacement.</td></tr>
              <tr><td><strong>Based-Indexed</strong></td><td><code>MOV AL, [BX+SI]</code></td><td>Base (<code>BX</code>/<code>BP</code>) + Index (<code>SI</code>/<code>DI</code>).</td></tr>
              <tr><td><strong>Based-Indexed + Disp</strong></td><td><code>MOV AL, [BX+SI+2]</code></td><td>Great for 2D arrays &amp; structs.</td></tr>
              <tr><td><strong>Segment Override</strong></td><td><code>MOV AL, ES:[DI]</code></td><td>Explicitly pick <code>ES:</code>, <code>CS:</code>, <code>SS:</code>, or <code>DS:</code>.</td></tr>
            </tbody>
          </table>`
        },
        {
          heading: "LEA vs OFFSET",
          html: `<p><code>MOV SI, OFFSET table</code> computes the address at <strong>assembly time</strong> (constant). <code>LEA SI, [BX+DI+4]</code> computes the effective address at <strong>runtime</strong> using registers — without touching memory or flags!</p>`
        }
      ],
      tryTitle: "Try Based-Indexed Addressing & LEA",
      tryTab: "terminal",
      tryCode: `; Lesson 11: Based-indexed addressing and LEA
ORG 100h

start:
    MOV BX, OFFSET table    ; Base pointer
    MOV SI, 2               ; Index = 2
    MOV AL, [BX+SI]         ; Load table[2] = 30h
    LEA DI, [BX+SI+1]       ; DI points to table[3] at runtime
    MOV AH, [DI]            ; Load table[3] = 40h -> AX = 4030h
    HLT

table DB 10h, 20h, 30h, 40h
`
    },
    {
      id: "strings",
      title: "12. String Instructions & Arrays",
      badge: "Strings",
      summary: "Process entire blocks of memory in a single instruction using MOVSB, STOSB, SCASB, REP, and DF.",
      sections: [
        {
          heading: "Hardware String Instructions",
          html: `<p>String ops always use <code>DS:SI</code> as source and <code>ES:DI</code> as destination, and automatically advance <code>SI</code>/<code>DI</code> by 1 (byte) or 2 (word) based on the Direction Flag (<code>DF</code>):</p>
          <ul class="tut-list">
            <li><code>CLD</code> sets <code>DF=0</code> (forward, increment) &middot; <code>STD</code> sets <code>DF=1</code> (backward, decrement).</li>
            <li><code>MOVSB</code> / <code>MOVSW</code> — Copy byte/word from <code>DS:[SI]</code> to <code>ES:[DI]</code>.</li>
            <li><code>STOSB</code> / <code>STOSW</code> — Fill <code>ES:[DI]</code> with <code>AL</code>/<code>AX</code>.</li>
            <li><code>LODSB</code> / <code>LODSW</code> — Load <code>DS:[SI]</code> into <code>AL</code>/<code>AX</code>.</li>
            <li><code>CMPSB</code> / <code>SCASB</code> — Compare strings or search for <code>AL</code> inside <code>ES:[DI]</code>.</li>
            <li><code>REP</code> / <code>REPE</code> / <code>REPNE</code> — Repeat <code>CX</code> times (or until <code>ZF</code> matches).</li>
          </ul>`
        }
      ],
      tryTitle: "Try REP STOSB & REP MOVSB",
      tryTab: "terminal",
      tryCode: `; Lesson 12: Fill buffer with '*' then copy a message with REP MOVSB
ORG 100h

start:
    CLD                     ; Forward direction (DF = 0)
    MOV DI, OFFSET buf
    MOV CX, 20
    MOV AL, '*'
    REP STOSB               ; Fill 20 bytes with '*'

    MOV SI, OFFSET src
    MOV DI, OFFSET buf
    MOV CX, 10
    REP MOVSB               ; Overwrite first 10 bytes with src

    MOV DX, OFFSET buf
    MOV AH, 09h
    INT 21h
    HLT

src DB '8086 FAST!'
buf DB 20 DUP(0), '$'
`
    },
    {
      id: "signed_bcd",
      title: "13. Signed Math, Two's Complement & BCD",
      badge: "Numbers",
      summary: "Work with negative numbers using NEG, CBW/CWD, IMUL/IDIV, and decimal packed BCD with DAA/DAS.",
      sections: [
        {
          heading: "Signed Numbers (Two's Complement)",
          html: `<p>In 8-bit signed math, bit 7 is the sign (<code>-128</code> to <code>+127</code>). In 16-bit, bit 15 is the sign (<code>-32,768</code> to <code>+32,767</code>).</p>
          <ul class="tut-list">
            <li><code>NEG AX</code> — Flips sign (computes <code>0 - AX</code>).</li>
            <li><code>CBW</code> — Sign-extends <code>AL</code> into <code>AX</code> (e.g., <code>FEh (-2) → FFFEh (-2)</code>).</li>
            <li><code>CWD</code> — Sign-extends <code>AX</code> into <code>DX:AX</code> (always run before <code>IDIV</code>!).</li>
            <li><code>IMUL</code> / <code>IDIV</code> — Signed multiply and divide.</li>
          </ul>`
        },
        {
          heading: "Packed BCD Adjust (DAA / DAS)",
          html: `<p>In packed BCD, each hex digit stores one decimal digit (0–9), e.g., <code>29h</code> means decimal 29. After <code>ADD AL, BL</code>, run <code>DAA</code> to fix invalid hex digits like <code>3Ah</code> into decimal <code>40h</code>!</p>`
        }
      ],
      tryTitle: "Try CBW, IDIV, NEG & DAA",
      tryTab: "terminal",
      tryCode: `; Lesson 13: Signed division (-20 / 4 = -5) and BCD DAA (29 + 15 = 44)
ORG 100h

start:
    ; Signed math: -20 / 4
    MOV AL, -20             ; AL = ECh (-20)
    CBW                     ; AX = FFECh (-20)
    MOV BL, 4
    IDIV BL                 ; AL = FBh (-5), AH = 00h

    ; Packed BCD addition: 29 + 15 = 44
    MOV AL, 29h
    ADD AL, 15h             ; Raw hex = 3Eh (not valid BCD!)
    DAA                     ; Fixed BCD = 44h! -> AL = 44h
    HLT
`
    },
    {
      id: "debugging_pitfalls",
      title: "14. Debugging, Recursion & Common Pitfalls",
      badge: "Best Practices",
      summary: "Learn how to use breakpoints, stack frames (BP), and avoid the top 5 beginner 8086 bugs.",
      sections: [
        {
          heading: "Debugging Workflow in 8086 Studio",
          html: `<ul class="tut-list">
            <li><strong>Breakpoints:</strong> Click any line number in the editor gutter (red dot) to pause execution right there.</li>
            <li><strong>Step Into (<code>F7</code>):</strong> Execute one instruction — enters inside <code>CALL</code> subroutines.</li>
            <li><strong>Step Over (<code>F8</code>):</strong> Execute a whole <code>CALL</code>, <code>INT</code>, or <code>REP</code> string loop in one jump.</li>
            <li><strong>Edit Live:</strong> Click any register value or double-click any memory byte to test edge cases immediately!</li>
          </ul>`
        },
        {
          heading: "Top 5 Classic 8086 Mistakes",
          html: `<ul class="tut-list">
            <li><strong>Forgetting <code>MOV DX, 0</code> before 16-bit <code>DIV</code>:</strong> Leftover bits in <code>DX</code> corrupt the dividend or trigger divide overflow.</li>
            <li><strong>Missing <code>'$'</code> on <code>INT 21h / AH=09h</code>:</strong> Without a <code>'$'</code> terminator, DOS keeps printing random memory bytes!</li>
            <li><strong>Confusing <code>MOV AX, var</code> vs <code>MOV AX, OFFSET var</code>:</strong> One reads the <em>value</em>; the other loads the <em>address</em>.</li>
            <li><strong>Unbalanced <code>PUSH</code> / <code>POP</code>:</strong> If you push inside a function and forget to pop before <code>RET</code>, the CPU returns to garbage!</li>
            <li><strong>Jump out of range:</strong> Conditional jumps (<code>JE</code>, <code>JNE</code>, <code>LOOP</code>) only reach <code>-128..+127</code> bytes on 8086.</li>
          </ul>`
        }
      ],
      tryTitle: "Try Debugging a Recursive Sum Function",
      tryTab: "terminal",
      tryCode: `; Lesson 14: Set a breakpoint on 'rec_sum:' & watch the Stack tab!
; Computes 5 + 4 + 3 + 2 + 1 = 15 (000Fh) recursively.
ORG 100h

start:
    MOV CX, 5
    CALL rec_sum            ; Returns result in AX = 000Fh (15)
    HLT

rec_sum:
    CMP CX, 0
    JE  base_zero
    PUSH CX                 ; Save current N on stack
    DEC CX
    CALL rec_sum            ; AX = sum(N-1)
    POP CX                  ; Restore N
    ADD AX, CX              ; AX = sum(N-1) + N
    RET
base_zero:
    MOV AX, 0
    RET
`
    }
  ];
})(window);
