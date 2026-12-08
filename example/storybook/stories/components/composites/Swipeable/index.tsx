//@ts-nocheck
import React, { useState } from 'react';
import { storiesOf } from '@storybook/react-native';
import {
  Box,
  Center,
  HStack,
  NativeBaseProvider,
  SwipeableGroup,
  SwipeableRow,
  Switch,
  Text,
  VStack,
  extendTheme,
} from 'native-base';
import Wrapper from './../../Wrapper';

interface Message {
  id: string;
  name: string;
  text: string;
  time: string;
  unread?: boolean;
  marked?: boolean;
}

const initialMessages: Message[] = [
  {
    id: 'm1',
    name: '林晓',
    text: '明天评审的材料已经发到群里了，记得提前看一遍。',
    time: '09:24',
    unread: true,
  },
  {
    id: 'm2',
    name: '产品群',
    text: '左滑消息可以露出「标记」和「删除」，大家可以体验一下新交互。',
    time: '08:57',
    unread: true,
  },
  {
    id: 'm3',
    name: '陈默',
    text: '手势冲突这块已经处理好了，竖滑照常滚动列表，横滑才会触发操作区。',
    time: '昨天',
  },
  {
    id: 'm4',
    name: '设计稿评审',
    text: '操作区的宽度和颜色都可以在主题里统一配置。',
    time: '昨天',
    marked: true,
  },
  {
    id: 'm5',
    name: '周舟',
    text: '读屏用户可以通过「显示操作」按钮打开，状态会朗读为已展开。',
    time: '周二',
  },
];

function MessageRow({
  message,
  swipeEnabled,
  rtl,
  actionWidth,
  onDelete,
  onToggleMark,
}: {
  message: Message;
  swipeEnabled: boolean;
  rtl: boolean;
  actionWidth?: number;
  onDelete: (id: string) => void;
  onToggleMark: (id: string) => void;
}) {
  return (
    <SwipeableRow
      testID={`message-${message.id}`}
      isDisabled={!swipeEnabled}
      direction={rtl ? 'rtl' : 'ltr'}
      actionWidth={actionWidth}
      openAccessibilityLabel={`显示 ${message.name} 的操作`}
      closeAccessibilityLabel={`收起 ${message.name} 的操作`}
      actions={[
        {
          key: 'mark',
          label: message.marked ? '已标记' : '标记',
          variant: 'mark',
          onPress: () => onToggleMark(message.id),
        },
        {
          key: 'delete',
          label: '删除',
          variant: 'destructive',
          onPress: () => onDelete(message.id),
        },
      ]}
    >
      <HStack
        alignItems="center"
        space={3}
        bg="white"
        px={4}
        py={3}
        borderBottomWidth={0.5}
        borderBottomColor="gray.200"
      >
        <Box
          w={10}
          h={10}
          borderRadius="full"
          bg="primary.600"
          alignItems="center"
          justifyContent="center"
        >
          <Text color="white" fontWeight="700">
            {message.name.charAt(0)}
          </Text>
        </Box>
        <VStack flex={1}>
          <HStack justifyContent="space-between" alignItems="center">
            <Text fontWeight="600" color="gray.900">
              {message.name}
            </Text>
            <Text fontSize="xs" color="gray.500">
              {message.time}
            </Text>
          </HStack>
          <Text numberOfLines={1} color="gray.600" mt={0.5}>
            {message.text}
          </Text>
        </VStack>
        {message.unread ? (
          <Box w={2} h={2} borderRadius="full" bg="red.500" />
        ) : null}
      </HStack>
    </SwipeableRow>
  );
}

export function MessageListExample() {
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [swipeEnabled, setSwipeEnabled] = useState(true);
  const [rtl, setRtl] = useState(false);

  const handleDelete = (id: string) => {
    setMessages((current) => current.filter((message) => message.id !== id));
  };

  const handleToggleMark = (id: string) => {
    setMessages((current) =>
      current.map((message) =>
        message.id === id ? { ...message, marked: !message.marked } : message
      )
    );
  };

  return (
    <Box flex={1} bg="gray.100">
      <HStack
        space={6}
        alignItems="center"
        px={4}
        py={3}
        bg="white"
        borderBottomWidth={0.5}
        borderBottomColor="gray.200"
      >
        <HStack space={2} alignItems="center">
          <Text fontSize="sm" color="gray.700">
            滑动操作
          </Text>
          <Switch
            size="sm"
            isChecked={swipeEnabled}
            onToggle={setSwipeEnabled}
            accessibilityLabel="启用滑动操作"
          />
        </HStack>
        <HStack space={2} alignItems="center">
          <Text fontSize="sm" color="gray.700">
            RTL
          </Text>
          <Switch
            size="sm"
            isChecked={rtl}
            onToggle={setRtl}
            accessibilityLabel="从右往左布局"
          />
        </HStack>
      </HStack>

      {messages.length > 0 ? (
        <SwipeableGroup>
          {messages.map((message) => (
            <MessageRow
              key={message.id}
              message={message}
              swipeEnabled={swipeEnabled}
              rtl={rtl}
              actionWidth={176}
              onDelete={handleDelete}
              onToggleMark={handleToggleMark}
            />
          ))}
        </SwipeableGroup>
      ) : (
        <Center flex={1}>
          <Text color="gray.500">没有消息了</Text>
        </Center>
      )}
    </Box>
  );
}

const customTheme = extendTheme({
  components: {
    SwipeableRow: {
      defaultProps: {
        actionWidth: 200,
        actionButtonWidth: 100,
      },
    },
    SwipeableAction: {
      baseStyle: {
        _text: {
          fontSize: 'md',
          fontWeight: '700',
        },
      },
      variants: {
        destructive: () => ({
          bg: 'orange.600',
          _text: { color: 'white' },
        }),
      },
    },
  },
});

export function ThemeCustomizationExample() {
  return (
    <NativeBaseProvider theme={customTheme}>
      <Box flex={1} bg="gray.100">
        <SwipeableGroup>
          {initialMessages.slice(0, 3).map((message) => (
            <MessageRow
              key={message.id}
              message={message}
              swipeEnabled
              rtl={false}
              actionWidth={undefined}
              onDelete={() => {}}
              onToggleMark={() => {}}
            />
          ))}
        </SwipeableGroup>
      </Box>
    </NativeBaseProvider>
  );
}

storiesOf('Swipeable', module)
  .addDecorator((getStory: any) => <Wrapper>{getStory()}</Wrapper>)
  .add('Message list (Delete / Mark)', () => <MessageListExample />)
  .add('Theme customization', () => <ThemeCustomizationExample />);
