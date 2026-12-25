<template>
  <InstructionSteps>
    <InstructionStep>
      Download the file.
      <InfoTooltipInline>
        <p>If a save prompt doesn't appear, try downloading the script again.</p>
      </InfoTooltipInline>
    </InstructionStep>
    <InstructionStep>
      If warned by your browser, keep the file.
      <InfoTooltipInline>
        <!--
          Tests (15/01/2023):
          - Edge (Defender activated): "filename isn't commonly downloaded..."
          - Chrome: No warning, downloads directly.
          - Firefox: No warning, downloads directly.
        -->
        <p>
          Browsers may warn you when downloading scripts.
        </p>
        <p>
          debloat.net scripts are open source and built in your browser, so you can read every
          command before you run it.
        </p>
        <p>
          In <strong>Edge</strong>:
        </p>
        <ol>
          <li>Select <strong>Keep</strong> from the downloads section.</li>
          <li>Click <strong>Show more</strong> on the next warning.</li>
          <li>Select <strong>Keep anyway</strong>.</li>
        </ol>
        <p>
          For <strong>Firefox</strong> and <strong>Chrome</strong>, typically no additional
          action is needed.
        </p>
      </InfoTooltipInline>
    </InstructionStep>
    <InstructionStep>
      If your antivirus (e.g., <strong>Defender</strong>) alerts you, address the warning.
      <InfoTooltipInline>
        <!--
          Tests (15/01/2023):
          - Edge (Defender activated): "Couldn't download - Virus detected"
          - Chrome: "Virus detected"
          - Firefox: Does not trigger false-positive on Defender somehow.
        -->
        <p>
          Depending on the script, antivirus software may incorrectly flag the download as a threat.
        </p>
        <p>
          These false positives are common for scripts that modify system settings.
          debloat.net is transparent and open source, so you can check what the script does.
        </p>
        <p>
          To handle false warnings in <strong>Defender</strong>:
        </p>
        <ol>
          <li>
            Open <strong>Virus & threat protection</strong> from
            the <strong>Start</strong> menu.
          </li>
          <li>
            Locate the event in <strong>Protection history</strong>
            that pertains to the script.
          </li>
          <li>In the event details, select <strong>Actions</strong> > <strong>Allow</strong>.</li>
          <li>If the script was deleted, please re-download it.</li>
        </ol>
        <blockquote>
          <strong>Caution:</strong>
          <p>For your security, remember to</p>
          <ul>
            <li>only allow scripts from trusted sources,</li>
            <li>avoid broad exclusions in your antivirus settings,</li>
            <li>and keep real-time protection enabled whenever possible.</li>
          </ul>
        </blockquote>
      </InfoTooltipInline>
    </InstructionStep>
    <InstructionStep>
      <!--
        Tests (15/01/2023):
        - Edge (Defender activated): No prompts
        - Chrome: No prompts
        - Firefox: "filename is executable file. Executable files may contain..?" OK/Cancel
      -->
      Open the downloaded file.
      <InfoTooltipInline>
        <p>
          Confirm any browser prompts to open the file.
        </p>
        <p>
          This standard security measure ensures that you are aware of the script execution.
        </p>
        <p>
          <strong>Firefox</strong> users, click <strong>OK</strong> to acknowledge the
          executable file warning.
        </p>
        <p>
          <strong>Edge</strong> and <strong>Chrome</strong> users usually will not
          encounter additional prompts.
        </p>
      </InfoTooltipInline>
    </InstructionStep>
    <InstructionStep>
      If prompted, confirm <strong>SmartScreen</strong> warnings.
      <InfoTooltipInline>
        <p>
          <strong>Defender SmartScreen</strong> may display a cautionary message.
        </p>
        <p>
          SmartScreen shows this warning for downloaded files that it does not recognize.
        </p>
        <p>
          Continue only if you downloaded this file from debloat.net. Then follow these steps:
        </p>
        <ol>
          <li>Select <strong>More info</strong>.</li>
          <li>Select <strong>Run anyway</strong>.</li>
        </ol>
      </InfoTooltipInline>
      <p>
        If <strong>Smart App Control</strong> is on, Windows blocks <code>.bat</code> files
        downloaded from the internet and offers no exception for a single file. See
        <a
          href="https://support.microsoft.com/windows/smart-app-control-faq-285ea03d-fa88-4d56-882e-6698afdb7003"
          target="_blank"
          rel="noopener noreferrer"
        >Microsoft's Smart App Control FAQ</a>.
      </p>
    </InstructionStep>
    <InstructionStep>
      If administrative permissions are requested, grant them.
      <InfoTooltipInline>
        <p>
          The script may request administrative rights to apply changes.
        </p>
        <p>
          This is necessary for the script to apply the intended privacy settings.
        </p>
        <p>
          Click <strong>Yes</strong> to authorize and run the script.
        </p>
        <p>
          If <strong>Administrator protection</strong> is on, or if you enter the password of a
          different administrator, settings of your own account do not change. The script warns
          you before it continues.
        </p>
      </InfoTooltipInline>
    </InstructionStep>
  </InstructionSteps>
</template>

<script lang="ts">
import { defineComponent } from 'vue';
import InstructionSteps from '../InstructionSteps.vue';
import InstructionStep from '../InstructionStep.vue';
import InfoTooltipInline from '../../Help/InfoTooltipInline.vue';

export default defineComponent({
  components: {
    InfoTooltipInline,
    InstructionSteps,
    InstructionStep,
  },
  props: {
    filename: {
      type: String,
      required: true,
    },
  },
});
</script>
